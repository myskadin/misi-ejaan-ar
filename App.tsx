import React, { useState, useEffect, useCallback } from 'react';
import { GameState, WordConfig, ARLetter } from './types';
import { PRESET_WORDS } from './constants';
import { saveScore, isHighScore, formatTime, getHighScores } from './services/scoreService';
import { generateGameFeedback } from './services/geminiService';
import { ARView } from './components/ARView';
import { Button } from './components/Button';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [selectedWordConfig, setSelectedWordConfig] = useState<WordConfig | null>(null);
  const [letters, setLetters] = useState<ARLetter[]>([]);
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);
  const [geminiFeedback, setGeminiFeedback] = useState<string>('');
  const [loadingFeedback, setLoadingFeedback] = useState<boolean>(false);
  const [playerName, setPlayerName] = useState<string>('');

  // Start Game Logic
  const startGame = (config: WordConfig) => {
    setSelectedWordConfig(config);
    
    // Generate AR Letters distributed in a circle
    const wordChars = config.word.split('');
    const newLetters: ARLetter[] = wordChars.map((char, index) => {
      // Random angle between 0 and 360
      const alpha = Math.random() * 360;
      // Random height (Beta) somewhat near eye level (-10 to 30 degrees)
      const beta = (Math.random() * 40) - 10;
      
      return {
        id: `${char}-${index}-${Date.now()}`,
        char,
        alpha,
        beta,
        isCollected: false
      };
    });

    setLetters(newLetters);
    setStartTime(Date.now());
    setGameState(GameState.PLAYING);
    setGeminiFeedback('');
  };

  // Collect Logic
  const handleCollectLetter = (id: string) => {
    setLetters(prev => {
      const updated = prev.map(l => l.id === id ? { ...l, isCollected: true } : l);
      
      // Check win condition
      const remaining = updated.filter(l => !l.isCollected);
      if (remaining.length === 0) {
        finishGame();
      }
      return updated;
    });
    
    // Haptic feedback if available
    if (navigator.vibrate) navigator.vibrate(50);
  };

  const finishGame = async () => {
    const end = Date.now();
    setEndTime(end);
    setGameState(GameState.FINISHED);
    
    // Call Gemini
    if (selectedWordConfig) {
      setLoadingFeedback(true);
      const feedback = await generateGameFeedback(selectedWordConfig.word, end - startTime);
      setGeminiFeedback(feedback);
      setLoadingFeedback(false);
    }
  };

  const handleSubmitScore = () => {
    if (playerName.trim() && selectedWordConfig) {
      saveScore(selectedWordConfig.id, playerName, endTime - startTime);
      setGameState(GameState.MENU);
      setPlayerName('');
    }
  };

  // --- VIEWS ---

  const renderMenu = () => (
    <div className="h-screen bg-gradient-to-b from-slate-900 to-slate-800 flex flex-col overflow-hidden">
      {/* Header Section - Fixed */}
      <div className="flex-none p-6 pt-10 text-center z-10 bg-slate-900/90 backdrop-blur-md shadow-xl border-b border-white/5">
        <h1 className="text-3xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500 mb-2">
          MISI EJAAN AR
        </h1>
        <p className="text-gray-400 text-sm md:text-base">Gerakkan iPad anda untuk mencari huruf!</p>
      </div>

      {/* Scrollable List Section */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 scroll-smooth">
        <div className="w-full max-w-md mx-auto pb-20">
          
          <div className="sticky top-0 z-20 bg-slate-800/95 backdrop-blur-md p-3 rounded-lg border border-white/10 shadow-lg mb-4 flex justify-between items-center">
             <h2 className="text-lg font-bold text-white">Pilih Misi Perkataan</h2>
             <span className="text-xs bg-black/40 text-gray-400 px-2 py-1 rounded-md">{PRESET_WORDS.length} Misi</span>
          </div>

          <div className="grid gap-3">
            {PRESET_WORDS.map((config) => (
              <div key={config.id} className="bg-slate-800 p-4 rounded-xl border border-slate-700 flex justify-between items-center shadow-lg hover:border-yellow-500/30 transition-all">
                 <div>
                   <div className="text-2xl font-bold text-white tracking-wider">{config.word}</div>
                   <div className={`text-xs font-bold uppercase px-2 py-1 rounded mt-1 inline-block 
                      ${config.difficulty === 'Mudah' ? 'bg-green-900 text-green-300' : 
                        config.difficulty === 'Sederhana' ? 'bg-yellow-900 text-yellow-300' : 
                        'bg-red-900 text-red-300'}`}>
                     {config.difficulty}
                   </div>
                 </div>
                 <div className="flex gap-2">
                   <Button 
                      onClick={() => startGame(config)} 
                      className="text-sm py-2 px-4 shadow-md"
                   >
                     MULA
                   </Button>
                   <Button 
                      variant="secondary"
                      className="text-sm py-2 px-3 shadow-md"
                      onClick={() => {
                          setSelectedWordConfig(config);
                          setGameState(GameState.LEADERBOARD);
                      }}
                   >
                     🏆
                   </Button>
                 </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderLeaderboard = () => {
    if (!selectedWordConfig) return null;
    const scores = getHighScores(selectedWordConfig.id);

    return (
      <div className="min-h-screen bg-slate-900 p-6 flex flex-col items-center justify-center">
        <div className="w-full max-w-md bg-slate-800 rounded-2xl p-6 shadow-2xl border border-slate-700">
          <h2 className="text-3xl font-bold text-center mb-2 text-yellow-400">Rekod Terpantas</h2>
          <h3 className="text-xl text-center text-white mb-6">Misi: {selectedWordConfig.word}</h3>
          
          {scores.length === 0 ? (
            <p className="text-center text-gray-500 py-8">Belum ada rekod. Jadilah yang pertama!</p>
          ) : (
            <div className="space-y-3">
              {scores.map((score, index) => (
                <div key={index} className="flex justify-between items-center bg-slate-900/50 p-3 rounded-lg border border-slate-700/50">
                  <div className="flex items-center gap-3">
                    <span className={`flex items-center justify-center w-8 h-8 rounded-full font-bold ${index === 0 ? 'bg-yellow-500 text-black' : 'bg-gray-700 text-gray-300'}`}>
                      {index + 1}
                    </span>
                    <span className="font-semibold text-white text-lg">{score.name}</span>
                  </div>
                  <span className="font-mono text-blue-300 font-bold">{formatTime(score.time)}</span>
                </div>
              ))}
            </div>
          )}
          
          <div className="mt-8">
            <Button fullWidth onClick={() => setGameState(GameState.MENU)}>Kembali</Button>
          </div>
        </div>
      </div>
    );
  };

  const renderGame = () => (
    <div className="relative h-screen w-screen overflow-hidden">
      {selectedWordConfig && (
        <>
          <ARView 
            word={selectedWordConfig.word}
            letters={letters}
            onCollectLetter={handleCollectLetter}
          />
          
          {/* HUD */}
          <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start z-30 pointer-events-none">
             <div className="bg-black/40 backdrop-blur-md p-3 rounded-xl border border-white/10">
                <div className="text-xs text-gray-300 uppercase mb-1">Perkataan</div>
                <div className="flex gap-1">
                  {selectedWordConfig.word.split('').map((char, idx) => {
                     // Check if this specific index is collected. 
                     // Note: My simplified logic allows collecting any matching char for the pool. 
                     // To visualize correctly, we match letters state to word index.
                     // Simple approach: count collected instances of char vs total instances
                     const totalCharCount = selectedWordConfig.word.split('').filter(c => c === char).length;
                     const collectedCharCount = letters.filter(l => l.char === char && l.isCollected).length;
                     
                     // This visualization logic is a bit tricky with duplicate letters.
                     // For the HUD, let's just check how many 'char' are collected.
                     // If we need to show exact position, we need to map specific letter IDs to indices.
                     // Let's simplify: Show collected letters in order if available.
                     
                     // Actually, let's just look at the `letters` array which was generated in order of the word.
                     const letterObj = letters[idx];
                     return (
                       <span key={idx} className={`w-8 h-10 flex items-center justify-center rounded font-bold text-xl border ${letterObj.isCollected ? 'bg-green-500 border-green-400 text-white' : 'bg-gray-800/50 border-gray-600 text-gray-500'}`}>
                         {char}
                       </span>
                     );
                  })}
                </div>
             </div>
             
             <Button 
               variant="danger" 
               className="pointer-events-auto py-2 px-4 text-sm"
               onClick={() => setGameState(GameState.MENU)}
             >
               X
             </Button>
          </div>
        </>
      )}
    </div>
  );

  const renderFinished = () => {
    const timeTaken = endTime - startTime;
    const isRecord = selectedWordConfig ? isHighScore(selectedWordConfig.id, timeTaken) : false;

    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6 relative overflow-hidden">
        {/* Background effects */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
           <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-500/20 rounded-full blur-3xl animate-pulse"></div>
        </div>

        <div className="relative z-10 w-full max-w-lg bg-slate-800/90 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-white/10 text-center">
           <h2 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-600 mb-4">TAHNIAH!</h2>
           
           <div className="mb-8">
             <p className="text-gray-400 uppercase tracking-widest text-sm mb-2">Masa Tercatat</p>
             <div className="text-6xl font-mono font-bold text-white">{formatTime(timeTaken)}</div>
           </div>

           {/* Gemini AI Feedback Section */}
           <div className="mb-8 bg-slate-700/50 rounded-xl p-4 border border-slate-600 min-h-[100px] flex items-center justify-center">
             {loadingFeedback ? (
               <div className="flex flex-col items-center gap-2">
                 <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                 <span className="text-sm text-blue-300 animate-pulse">Gemini sedang menulis ucapan...</span>
               </div>
             ) : (
               <div className="text-left">
                 <p className="text-white italic text-lg leading-relaxed">"{geminiFeedback}"</p>
               </div>
             )}
           </div>

           {isRecord && (
             <div className="mb-8 animate-bounce-subtle">
               <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-xl p-4">
                 <p className="text-yellow-400 font-bold text-lg mb-2">🌟 REKOD BARU! 🌟</p>
                 <input 
                   type="text"
                   maxLength={12}
                   placeholder="Taip nama anda"
                   value={playerName}
                   onChange={(e) => setPlayerName(e.target.value)}
                   className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white text-center font-bold text-xl focus:outline-none focus:border-yellow-500 transition-colors"
                 />
               </div>
             </div>
           )}

           <div className="space-y-3">
             {isRecord ? (
               <Button fullWidth onClick={handleSubmitScore} disabled={!playerName.trim()}>
                 Simpan Rekod
               </Button>
             ) : (
               <Button fullWidth onClick={() => setGameState(GameState.MENU)}>
                 Menu Utama
               </Button>
             )}
           </div>
        </div>
      </div>
    );
  };

  return (
    <div className="font-sans">
      {gameState === GameState.MENU && renderMenu()}
      {gameState === GameState.LEADERBOARD && renderLeaderboard()}
      {gameState === GameState.PLAYING && renderGame()}
      {gameState === GameState.FINISHED && renderFinished()}
    </div>
  );
};

export default App;