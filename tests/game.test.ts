import { describe, expect, it } from 'vitest';
import { GameEngine } from '../src/engine/game';
import type { GameConfig } from '../src/engine/types';

const twoPlayerConfig: GameConfig = {
  rows: 5,
  cols: 5,
  mode: 'local',
  players: [
    { id: 1, name: 'P1', color: '#ff0000', isCPU: false, difficulty: 'medium' },
    { id: 2, name: 'P2', color: '#00ffff', isCPU: false, difficulty: 'medium' },
  ],
};

describe('GameEngine', () => {
  it('enforces placement validity and rotates turns', () => {
    const engine = new GameEngine(twoPlayerConfig);
    engine.startNewGame();

    expect(engine.phase).toBe('AWAITING_INPUT');
    expect(engine.currentPlayer.id).toBe(1);

    engine.applyMove(0, 0);
    expect(engine.currentPlayer.id).toBe(2);
    // Player 2 cannot place on Player 1's cell
    expect(engine.canPlaceAt(0, 0)).toBe(false);
    expect(engine.canPlaceAt(0, 1)).toBe(true);
  });

  it('supports 1-step undo before win state and disables undo after win', () => {
    const engine = new GameEngine(twoPlayerConfig);
    engine.startNewGame();

    engine.applyMove(0, 0); // P1
    expect(engine.canUndo()).toBe(true);
    expect(engine.undo()).toBe(true);
    expect(engine.currentPlayer.id).toBe(1);
    expect(engine.board[0][0]).toEqual({ count: 0, owner: null });
    expect(engine.canUndo()).toBe(false);

    // Play to win: P1 at (0,0), P2 at (0,1), P1 explodes (0,0) and captures (0,1)
    engine.applyMove(0, 0);
    engine.applyMove(0, 1);
    const waves = engine.applyMove(0, 0);
    expect(waves.length).toBe(1);
    expect(engine.phase).toBe('GAME_OVER');
    expect(engine.winnerId).toBe(1);
    expect(engine.canUndo()).toBe(false);
    expect(engine.undo()).toBe(false);
  });
});
