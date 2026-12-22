import { describe, expect, it } from 'vitest';
import { resolveMoveWaves } from '../src/engine/explosion';
import { createEmptyBoard, criticalMass } from '../src/engine/rules';

describe('criticalMass', () => {
  it('returns 2 for corners, 3 for edges, 4 for interior on 9x6', () => {
    expect(criticalMass(0, 0, 9, 6)).toBe(2);
    expect(criticalMass(8, 5, 9, 6)).toBe(2);
    expect(criticalMass(0, 3, 9, 6)).toBe(3);
    expect(criticalMass(4, 0, 9, 6)).toBe(3);
    expect(criticalMass(4, 3, 9, 6)).toBe(4);
  });
});

describe('resolveMoveWaves (BFS & infinite-loop guard)', () => {
  it('explodes a corner cell when it reaches 2 orbs and converts neighbors', () => {
    const board = createEmptyBoard(5, 5);
    board[0][0] = { count: 1, owner: 1 };
    board[0][1] = { count: 1, owner: 2 };

    const res = resolveMoveWaves(board, 0, 0, 1, true);
    expect(res.waves.length).toBe(1);
    expect(res.finalBoard[0][0]).toEqual({ count: 0, owner: null });
    expect(res.finalBoard[0][1]).toEqual({ count: 2, owner: 1 });
    expect(res.finalBoard[1][0]).toEqual({ count: 1, owner: 1 });
    expect(res.winnerId).toBe(1);
  });

  it('resolves multi-wave cascades in breadth-first order', () => {
    const board = createEmptyBoard(4, 4);
    // Corner (0,0) has 1, neighbor (0,1) has 2 (edge cm=3), (1,1) has 1 enemy orb
    board[0][0] = { count: 1, owner: 1 };
    board[0][1] = { count: 2, owner: 1 };
    board[3][3] = { count: 1, owner: 2 }; // Enemy survives at far corner

    const res = resolveMoveWaves(board, 0, 0, 1, true);
    expect(res.waves.length).toBe(2);
    expect(res.waves[0].explosions[0].from).toEqual({ r: 0, c: 0 });
    expect(res.waves[1].explosions[0].from).toEqual({ r: 0, c: 1 });
    expect(res.winnerId).toBeNull();
  });

  it('terminates immediately when only 1 player remains (prevents infinite cascade)', () => {
    // Fill a 3x3 board near critical mass so an explosion would otherwise bounce forever
    const board = createEmptyBoard(3, 3);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const cm = criticalMass(r, c, 3, 3);
        board[r][c] = { count: cm - 1, owner: 1 };
      }
    }
    // Single enemy orb adjacent to (0,0)
    board[0][1] = { count: 1, owner: 2 };

    const res = resolveMoveWaves(board, 0, 0, 1, true);
    // Must halt as soon as player 2 is wiped out, never hanging in an infinite loop
    expect(res.winnerId).toBe(1);
    expect(res.waves.length).toBeGreaterThanOrEqual(1);
    expect(res.waves.length).toBeLessThan(10);
  });
});
