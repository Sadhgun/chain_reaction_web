import {
  checkSoleWinner,
  cloneBoard,
  criticalMass,
  getNeighbors,
} from './rules';
import type { Board, Coord, ExplosionEvent, WaveStep } from './types';

export interface ResolutionResult {
  finalBoard: Board;
  waves: WaveStep[];
  winnerId: number | null;
}

/**
 * Places an orb at (r, c) for `playerId` and resolves all resulting
 * chain-reaction explosions wave-by-wave using a breadth-first queue.
 *
 * Crucial edge case: checks for a sole remaining owner after EVERY wave so
 * an infinite cascade terminates immediately once 1 player controls the board.
 */
export function resolveMoveWaves(
  initialBoard: Board,
  r: number,
  c: number,
  playerId: number,
  allFirstTurnsComplete: boolean,
): ResolutionResult {
  const board = cloneBoard(initialBoard);
  const rows = board.length;
  const cols = board[0].length;

  board[r][c].count += 1;
  board[r][c].owner = playerId;

  const waves: WaveStep[] = [];
  let waveQueue: Coord[] = [];

  if (board[r][c].count >= criticalMass(r, c, rows, cols)) {
    waveQueue.push({ r, c });
  }

  let waveIndex = 0;
  let winnerId: number | null = null;

  while (waveQueue.length > 0) {
    const nextWaveQueue: Coord[] = [];
    const queuedKeys = new Set<number>();
    const explosions: ExplosionEvent[] = [];

    for (const pos of waveQueue) {
      const cell = board[pos.r][pos.c];
      const cm = criticalMass(pos.r, pos.c, rows, cols);
      if (cell.count < cm) continue;

      cell.count -= cm;
      if (cell.count <= 0) {
        cell.count = 0;
        cell.owner = null;
      }

      const targets = getNeighbors(pos.r, pos.c, rows, cols);
      explosions.push({ from: pos, targets, playerId });

      for (const n of targets) {
        const neighbor = board[n.r][n.c];
        neighbor.count += 1;
        neighbor.owner = playerId;

        const nCm = criticalMass(n.r, n.c, rows, cols);
        if (neighbor.count >= nCm) {
          const key = n.r * cols + n.c;
          if (!queuedKeys.has(key)) {
            queuedKeys.add(key);
            nextWaveQueue.push(n);
          }
        }
      }
    }

    if (explosions.length === 0) break;

    winnerId = checkSoleWinner(board, allFirstTurnsComplete);

    waves.push({
      waveIndex,
      explosions,
      boardAfter: cloneBoard(board),
      winnerId,
    });

    if (winnerId !== null) {
      // Immediately halt cascade: 1 player controls the entire board
      break;
    }

    waveQueue = nextWaveQueue;
    waveIndex += 1;
  }

  return {
    finalBoard: board,
    waves,
    winnerId,
  };
}
