export interface Score {
  name: string;
  time: number; // in milliseconds
  date: string;
}

export interface WordConfig {
  id: string;
  word: string;
  difficulty: 'Mudah' | 'Sederhana' | 'Sukar';
}

export interface ARLetter {
  id: string;
  char: string;
  alpha: number; // 0-360 degrees (Horizontal position)
  beta: number;  // -90 to 90 degrees (Vertical position)
  isCollected: boolean;
}

export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  FINISHED = 'FINISHED',
  LEADERBOARD = 'LEADERBOARD'
}

// For iOS 13+ DeviceOrientation permission
export interface DeviceOrientationEventiOS extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}