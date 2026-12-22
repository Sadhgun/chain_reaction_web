import { resolveMoveWaves } from './explosion';
import {
  countOrbsByPlayer,
  criticalMass,
  getNeighbors,
  getValidMoves,
} from './rules';
import type { AIDifficulty, Board, Coord } from './types';

/**
 * Selects a move for a CPU player based on the configured difficulty.
 */
export function chooseAIMove(
  board: Board,
  playerId: number,
  difficulty: AIDifficulty,
  allFirstTurnsComplete: boolean,
): Coord {
  const validMoves = getValidMoves(board, playerId);
  if (validMoves.length === 0) {
    throw new Error(`No valid moves available for CPU player ${playerId}`);
  }

  if (difficulty === 'easy') {
    return validMoves[Math.floor(Math.random() * validMoves.length)];
  }

  if (difficulty === 'medium') {
    return chooseMediumMove(board, validMoves, playerId);
  }

  return chooseHardMove(board, validMoves, playerId, allFirstTurnsComplete);
}

function chooseMediumMove(board: Board, validMoves: Coord[], playerId: number): Coord {
  const rows = board.length;
  const cols = board[0].length;
  let bestScore = -Infinity;
  let bestMoves: Coord[] = [];

  for (const move of validMoves) {
    const cell = board[move.r][move.c];
    const cm = criticalMass(move.r, move.c, rows, cols);
    const neighbors = getNeighbors(move.r, move.c, rows, cols);

    let score = 0;

    // Bonus for building toward critical mass or triggering an explosion
    if (cell.count + 1 >= cm) {
      score += 8;
    } else if (cell.count + 1 === cm - 1) {
      score += 3;
    }

    // Prefer corners and edges early
    if (cm === 2) score += 2.5;
    else if (cm === 3) score += 1;

    for (const n of neighbors) {
      const nb = board[n.r][n.c];
      const nCm = criticalMass(n.r, n.c, rows, cols);
      if (nb.owner !== null && nb.owner !== playerId) {
        const enemyCritical = nb.count === nCm - 1;
        if (cell.count + 1 >= cm) {
          // We explode first and capture!
          score += 5 + nb.count;
        } else if (enemyCritical) {
          // Dangerous to sit next to an enemy about to explode
          score -= 6;
        }
      }
    }

    // Tiny random tie-breaker
    score += Math.random() * 0.25;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (Math.abs(score - bestScore) < 1e-6) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function chooseHardMove(
  board: Board,
  validMoves: Coord[],
  playerId: number,
  allFirstTurnsComplete: boolean,
): Coord {
  const rows = board.length;
  const cols = board[0].length;

  // On large boards, pre-filter or evaluate all valid moves (<= 180 cells, very fast)
  let bestScore = -Infinity;
  let bestMoves: Coord[] = [];

  for (const move of validMoves) {
    const res = resolveMoveWaves(board, move.r, move.c, playerId, allFirstTurnsComplete);

    // Immediate win is highest priority
    if (res.winnerId === playerId) {
      return move;
    }

    const score = evaluateBoard(res.finalBoard, playerId, rows, cols) + Math.random() * 0.05;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (Math.abs(score - bestScore) < 1e-6) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function evaluateBoard(board: Board, playerId: number, rows: number, cols: number): number {
  const counts = countOrbsByPlayer(board);
  const myOrbs = counts.get(playerId) ?? 0;

  let maxEnemyOrbs = 0;
  for (const [id, count] of counts.entries()) {
    if (id !== playerId && count > maxEnemyOrbs) {
      maxEnemyOrbs = count;
    }
  }

  let score = (myOrbs - maxEnemyOrbs) * 2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = board[r][c];
      if (cell.owner !== playerId) continue;

      const cm = criticalMass(r, c, rows, cols);
      // Corner/edge control
      if (cm === 2) score += 2.5;
      else if (cm === 3) score += 1.2;

      const isCritical = cell.count === cm - 1;
      if (isCritical) score += 1.8;

      // Check neighbor threats
      const neighbors = getNeighbors(r, c, rows, cols);
      for (const n of neighbors) {
        const nb = board[n.r][n.c];
        if (nb.owner !== null && nb.owner !== playerId) {
          const nCm = criticalMass(n.r, n.c, rows, cols);
          if (nb.count === nCm - 1 && !isCritical) {
            score -= 3.5;
          } else if (nb.count === nCm - 1 && isCritical) {
            score += 2.0; // Mutual threat, we can strike if it's our turn
          }
        }
      }
    }
  }

  return score;
}
