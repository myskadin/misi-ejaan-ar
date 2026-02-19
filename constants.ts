import { WordConfig } from './types';

export const PRESET_WORDS: WordConfig[] = [
  { id: '1', word: 'BOLA', difficulty: 'Mudah' },
  { id: '2', word: 'BUKU', difficulty: 'Mudah' },
  { id: '3', word: 'MEJA', difficulty: 'Mudah' },
  { id: '4', word: 'RUMAH', difficulty: 'Sederhana' },
  { id: '5', word: 'POKOK', difficulty: 'Sederhana' },
  { id: '6', word: 'KUCING', difficulty: 'Sederhana' },
  { id: '7', word: 'KERETA', difficulty: 'Sederhana' },
  { id: '8', word: 'SEKOLAH', difficulty: 'Sukar' },
  { id: '9', word: 'MALAYSIA', difficulty: 'Sukar' },
  { id: '10', word: 'KOMPUTER', difficulty: 'Sukar' },
];

export const MAX_HIGH_SCORES = 5;
export const LETTER_COLLECTION_DISTANCE = 15; // Degrees tolerance to collect