import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ARLetter, DeviceOrientationEventiOS } from '../types';
import { LETTER_COLLECTION_DISTANCE } from '../constants';
import { Button } from './Button';

interface ARViewProps {
  word: string;
  letters: ARLetter[];
  onCollectLetter: (id: string) => void;
}

export const ARView: React.FC<ARViewProps> = ({ word, letters, onCollectLetter }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [orientation, setOrientation] = useState({ alpha: 0, beta: 0 }); // Alpha (Compass), Beta (Tilt)
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);
  const [manualMode, setManualMode] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [showGuide, setShowGuide] = useState<boolean>(true); // Initial helper guide

  // Manual mode refs
  const isDragging = useRef(false);
  const lastMousePosition = useRef({ x: 0, y: 0 });

  // Camera Setup
  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          } 
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error(err);
        // Don't block completely if camera fails, just let them play with black bg
        setError("Kamera tidak dapat diakses. Anda masih boleh bermain dengan latar belakang gelap.");
      }
    };

    startCamera();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Sensor Handling
  const handleOrientation = useCallback((event: DeviceOrientationEvent) => {
    if (manualMode) return;

    let alpha = event.alpha || 0;
    let beta = event.beta || 0;
    
    // iOS WebkitCompassHeading
    // @ts-ignore 
    if (event.webkitCompassHeading) {
      // @ts-ignore
      alpha = event.webkitCompassHeading;
    }

    setOrientation({ alpha, beta });
  }, [manualMode]);

  const requestSensorAccess = async () => {
    setError('');
    
    // iOS 13+ requirement
    if (
      typeof DeviceOrientationEvent !== 'undefined' && 
      typeof (DeviceOrientationEvent as unknown as DeviceOrientationEventiOS).requestPermission === 'function'
    ) {
      try {
        const permissionState = await (DeviceOrientationEvent as unknown as DeviceOrientationEventiOS).requestPermission?.();
        if (permissionState === 'granted') {
          setPermissionGranted(true);
          window.addEventListener('deviceorientation', handleOrientation);
          setShowGuide(false);
        } else {
          setError("Akses sensor ditolak oleh iPad. Sila guna Mod Manual.");
        }
      } catch (e) {
        console.error(e);
        setError("Ralat sensor berlaku. Sila guna Mod Manual.");
      }
    } else {
      // Non-iOS or older devices
      setPermissionGranted(true);
      window.addEventListener('deviceorientation', handleOrientation);
      setShowGuide(false);
    }
  };

  // Manual Mode Handlers (Touch/Mouse)
  const startDrag = (x: number, y: number) => {
    isDragging.current = true;
    lastMousePosition.current = { x, y };
  };

  const moveDrag = (x: number, y: number) => {
    if (!isDragging.current) return;
    
    const deltaX = x - lastMousePosition.current.x;
    const deltaY = y - lastMousePosition.current.y;
    
    setOrientation(prev => {
      let newAlpha = prev.alpha - (deltaX * 0.5); // Sensitivity
      let newBeta = prev.beta - (deltaY * 0.5);

      // Wrap Alpha
      if (newAlpha < 0) newAlpha += 360;
      if (newAlpha > 360) newAlpha -= 360;

      // Clamp Beta
      if (newBeta < -90) newBeta = -90;
      if (newBeta > 90) newBeta = 90;

      return { alpha: newAlpha, beta: newBeta };
    });

    lastMousePosition.current = { x, y };
  };

  const endDrag = () => {
    isDragging.current = false;
  };

  // Cleanup listeners
  useEffect(() => {
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [handleOrientation]);

  // Helper to calculate delta and wrap angles
  const calculateDeltas = (letter: ARLetter) => {
    let deltaAlpha = letter.alpha - orientation.alpha;
    if (deltaAlpha > 180) deltaAlpha -= 360;
    if (deltaAlpha < -180) deltaAlpha += 360;

    const betaOffset = manualMode ? 0 : 45;
    let deltaBeta = letter.beta - (orientation.beta - betaOffset);
    if (deltaBeta > 180) deltaBeta -= 360;
    if (deltaBeta < -180) deltaBeta += 360;

    return { deltaAlpha, deltaBeta };
  };

  // Render Loop Logic (Positioning letters)
  const getLetterStyle = (letter: ARLetter) => {
    const { deltaAlpha, deltaBeta } = calculateDeltas(letter);

    const isVisible = Math.abs(deltaAlpha) < 45 && Math.abs(deltaBeta) < 30;

    // Convert to screen percentage (50% is center)
    const left = 50 + (deltaAlpha * 2.2); 
    const top = 50 + (deltaBeta * 2.2);

    return {
      display: isVisible && !letter.isCollected ? 'flex' : 'none',
      left: `${left}%`,
      top: `${top}%`,
      transform: 'translate(-50%, -50%)',
      opacity: isVisible ? 1 : 0,
      scale: isVisible ? 1 : 0
    };
  };

  // Collision Detection
  useEffect(() => {
    if (!permissionGranted && !manualMode) return;

    const checkCollisions = () => {
      letters.forEach(letter => {
        if (letter.isCollected) return;

        const { deltaAlpha, deltaBeta } = calculateDeltas(letter);
        const dist = Math.sqrt(deltaAlpha * deltaAlpha + deltaBeta * deltaBeta);

        if (dist < LETTER_COLLECTION_DISTANCE) {
          onCollectLetter(letter.id);
        }
      });
    };
    
    const interval = setInterval(checkCollisions, 200);
    return () => clearInterval(interval);
  }, [orientation, letters, onCollectLetter, permissionGranted, manualMode]);

  // Navigation Arrow Logic
  const getNavigationArrow = () => {
    const activeLetters = letters.filter(l => !l.isCollected);
    if (activeLetters.length === 0) return null;

    let nearestDist = Infinity;
    let targetDeltaAlpha = 0;
    let targetDeltaBeta = 0;

    // Find the closest letter
    activeLetters.forEach(letter => {
      const { deltaAlpha, deltaBeta } = calculateDeltas(letter);
      const dist = Math.sqrt(deltaAlpha * deltaAlpha + deltaBeta * deltaBeta);
      
      if (dist < nearestDist) {
        nearestDist = dist;
        targetDeltaAlpha = deltaAlpha;
        targetDeltaBeta = deltaBeta;
      }
    });

    // Don't show arrow if very close (already in crosshair)
    if (nearestDist < 10) return null;

    // Calculate rotation angle
    // Math.atan2(y, x) -> y is vertical (beta), x is horizontal (alpha)
    // Positive deltaBeta means the object is "down" relative to center
    // Positive deltaAlpha means "right"
    const angleRad = Math.atan2(targetDeltaBeta, targetDeltaAlpha);
    const angleDeg = angleRad * (180 / Math.PI);

    return { angleDeg, distance: nearestDist };
  };

  const navInfo = getNavigationArrow();

  // Enable manual mode helper
  const enableManualMode = () => {
    setManualMode(true);
    setPermissionGranted(false); // Disable sensor requirement
    window.removeEventListener('deviceorientation', handleOrientation);
    setError('');
    setShowGuide(false);
  };

  return (
    <div 
      className="relative w-full h-full overflow-hidden bg-black select-none"
      // Touch events for manual mode
      onTouchStart={(e) => manualMode && startDrag(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchMove={(e) => manualMode && moveDrag(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchEnd={endDrag}
      onMouseDown={(e) => manualMode && startDrag(e.clientX, e.clientY)}
      onMouseMove={(e) => manualMode && moveDrag(e.clientX, e.clientY)}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
    >
      {/* Camera Feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute top-0 left-0 w-full h-full object-cover z-0"
      />

      {/* Debug Info (Tiny overlay to verify sensors are working) */}
      <div className="absolute bottom-1 right-1 z-40 text-[10px] text-green-400 bg-black/50 px-1 pointer-events-none font-mono">
        A:{Math.round(orientation.alpha)} B:{Math.round(orientation.beta)} {manualMode ? '(MANUAL)' : '(SENSOR)'}
      </div>

      {/* Permission / Initial Overlay */}
      {!permissionGranted && !manualMode && !error && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/90 p-6 backdrop-blur-md">
          <div className="text-center bg-slate-800 text-white p-6 rounded-2xl max-w-sm border border-slate-600 shadow-2xl">
            <div className="text-5xl mb-4 animate-bounce">📱</div>
            <h2 className="text-2xl font-bold mb-2 text-yellow-400">Mod Permainan</h2>
            <p className="mb-6 text-gray-300 text-sm">
              Pilih cara anda ingin bermain. Untuk pengalaman terbaik, gunakan Sensor Gerakan.
            </p>
            
            <div className="space-y-3">
              <Button 
                onClick={requestSensorAccess}
                className="w-full"
              >
                Guna Sensor (Gerakkan iPad)
              </Button>
              
              <Button 
                onClick={enableManualMode}
                variant="secondary"
                className="w-full"
              >
                Guna Sentuhan (Swipe Skrin)
              </Button>
            </div>
            
            <p className="text-[10px] text-gray-500 mt-4">
              Tip: Jika sensor tidak berfungsi pada iPad, pastikan anda menggunakan mod "Mobile Website" (Tekan 'Aa' di bar alamat).
            </p>
          </div>
        </div>
      )}

      {/* Error / Fallback Overlay */}
      {error && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-red-900/90 p-6 backdrop-blur-sm">
          <div className="text-white text-center max-w-md bg-black/50 p-6 rounded-xl border border-red-500/50">
            <h3 className="text-xl font-bold mb-2 text-red-300">Isu Dikesan</h3>
            <p className="text-sm mb-6">{error}</p>
            <Button onClick={enableManualMode} className="w-full bg-green-600 hover:bg-green-700">
              Main Tanpa Sensor (Sentuh)
            </Button>
            <p className="text-xs text-white/50 mt-4 border-t border-white/10 pt-2">
              Masalah sensor? Cuba tekan 'Aa' pada Safari dan pilih "Request Mobile Website".
            </p>
          </div>
        </div>
      )}

      {/* AR Letters Layer */}
      <div className="absolute inset-0 z-10 pointer-events-none preserve-3d">
        {letters.map(letter => (
          <div
            key={letter.id}
            className="absolute flex items-center justify-center w-24 h-24 rounded-full transition-all duration-75 ease-linear"
            style={getLetterStyle(letter)}
          >
             <div className="relative w-full h-full flex items-center justify-center bg-white/20 backdrop-blur-md rounded-full border-4 border-yellow-400 shadow-[0_0_30px_rgba(250,204,21,0.8)] animate-pulse-slow">
                <span className="text-5xl font-black text-yellow-300 drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">
                  {letter.char}
                </span>
             </div>
          </div>
        ))}
      </div>

      {/* Navigation Arrow */}
      {navInfo && (
        <div 
          className="absolute top-1/2 left-1/2 z-15 pointer-events-none"
          style={{ 
            transform: `translate(-50%, -50%) rotate(${navInfo.angleDeg}deg)`,
            // Move it slightly away from center (radius 80px)
          }}
        >
          {/* Container wrapper ensuring rotation happens around center screen, but the arrow is offset */}
          <div className="relative w-[180px] h-[180px] flex items-center justify-end -ml-[90px] -mt-[90px]">
             {/* The Arrow Icon */}
             <div className="animate-pulse drop-shadow-[0_0_10px_rgba(255,255,0,0.8)]">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M13 5L20 12L13 19M20 12H4" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
             </div>
          </div>
        </div>
      )}

      {/* Crosshair / HUD */}
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
        <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="40" cy="40" r="38" stroke="white" strokeWidth="2" strokeOpacity="0.3" strokeDasharray="4 4"/>
          <circle cx="40" cy="40" r="4" fill="red" fillOpacity="0.8"/>
          <line x1="40" y1="0" x2="40" y2="15" stroke="white" strokeWidth="2"/>
          <line x1="40" y1="65" x2="40" y2="80" stroke="white" strokeWidth="2"/>
          <line x1="0" y1="40" x2="15" y2="40" stroke="white" strokeWidth="2"/>
          <line x1="65" y1="40" x2="80" y2="40" stroke="white" strokeWidth="2"/>
        </svg>
      </div>

      {/* Manual Mode Indicator */}
      {manualMode && (
        <div className="absolute bottom-20 left-0 right-0 flex justify-center pointer-events-none z-30">
           <div className="bg-blue-600/80 text-white text-sm px-4 py-1 rounded-full animate-pulse shadow-lg backdrop-blur-sm">
             👆 Gesek skrin untuk cari huruf
           </div>
        </div>
      )}

      {/* Target Helper */}
      <div className="absolute bottom-8 left-0 right-0 z-20 flex justify-center pointer-events-none">
         <div className="bg-black/60 px-6 py-3 rounded-full text-center text-white backdrop-blur-md border border-white/10 shadow-xl">
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Cari Huruf</p>
            <p className="text-xl font-black text-yellow-400 drop-shadow-md">{word}</p>
         </div>
      </div>
    </div>
  );
};