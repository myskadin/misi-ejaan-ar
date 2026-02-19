import { Score, WordConfig } from '../types';
import { MAX_HIGH_SCORES } from '../constants';

const STORAGE_KEY_PREFIX = 'misi_ejaan_scores_';

export const getHighScores = (wordId: string): Score[] => {
  const data = localStorage.getItem(`${STORAGE_KEY_PREFIX}${wordId}`);
  return data ? JSON.parse(data) : [];
};

export const saveScore = (wordId: string, name: string, time: number) => {
  const currentScores = getHighScores(wordId);
  const newScore: Score = { name, time, date: new Date().toISOString() };
  
  const updatedScores = [...currentScores, newScore]
    .sort((a, b) => a.time - b.time)
    .slice(0, MAX_HIGH_SCORES);
    
  localStorage.setItem(`${STORAGE_KEY_PREFIX}${wordId}`, JSON.stringify(updatedScores));
};

export const isHighScore = (wordId: string, time: number): boolean => {
  const scores = getHighScores(wordId);
  if (scores.length < MAX_HIGH_SCORES) return true;
  return time < scores[scores.length - 1].time;
};

export const formatTime = (ms: number): string => {
  const seconds = Math.floor(ms / 1000);
  const milliseconds = Math.floor((ms % 1000) / 10);
  return `${seconds}.${milliseconds.toString().padStart(2, '0')}s`;
};