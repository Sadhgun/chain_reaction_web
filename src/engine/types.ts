export type GamePhase =
  | 'SETUP'
  | 'AWAITING_INPUT'
  | 'RESOLVING_WAVE'
  | 'AI_THINKING'
  | 'GAME_OVER';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export type GameMode = 'local' | 'cpu';

export interface PlayerConfig {
  id: number;
  name: string;
  color: string;
  isCPU: boolean;
  difficulty: AIDifficulty;
}

export interface PlayerState extends PlayerConfig {
  hasPlacedFirstOrb: boolean;
  eliminated: boolean;
  orbCount: number;
}

export interface Cell {
  count: number;
  owner: number | null;
}

export type Board = Cell[][];

export interface Coord {
  r: number;
  c: number;
}

export interface GameConfig {
  rows: number;
  cols: number;
  mode: GameMode;
  players: PlayerConfig[];
}

export interface ExplosionEvent {
  from: Coord;
  targets: Coord[];
  playerId: number;
}

export interface WaveStep {
  waveIndex: number;
  explosions: ExplosionEvent[];
  /** Board state after this wave's explosions are applied */
  boardAfter: Board;
  /** Winner ID if the cascade terminated due to <= 1 player remaining */
  winnerId: number | null;
}

export interface MoveSnapshot {
  board: Board;
  players: PlayerState[];
  currentPlayerIndex: number;
  lastMove: { r: number; c: number; playerId: number } | null;
}
