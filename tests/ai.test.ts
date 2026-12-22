import { describe, expect, it } from 'vitest';
import { chooseAIMove } from '../src/engine/ai';
import { createEmptyBoard, isValidMove } from '../src/engine/rules';

describe('CPU AI', () => {
  it('returns a valid move for easy, medium, and hard difficulties', () => {
    const board = createEmptyBoard(6, 5);
    board[0][0] = { count: 1, owner: 1 };
    board[2][2] = { count: 2, owner: 2 };

    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const move = chooseAIMove(board, 2, diff, true);
      expect(isValidMove(board, move.r, move.c, 2)).toBe(true);
    }
  });

  it('hard AI takes an immediate winning explosion when available', () => {
    const board = createEmptyBoard(4, 4);
    board[0][0] = { count: 1, owner: 2 };
    board[0][1] = { count: 1, owner: 1 };

    const move = chooseAIMove(board, 2, 'hard', true);
    expect(move).toEqual({ r: 0, c: 0 });
  });
});
