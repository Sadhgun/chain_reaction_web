import type { Board, Coord, PlayerState } from './types';

export const ORTHOGONAL_DIRS: readonly Coord[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
];

/**
 * Returns the critical mass for a cell at (r, c):
 * - Corner: 2
 * - Edge: 3
 * - Interior: 4
 */
export function criticalMass(r: number, c: number, rows: number, cols: number): number {
  let mass = 4;
  if (r === 0 || r === rows - 1) mass -= 1;
  if (c === 0 || c === cols - 1) mass -= 1;
  return mass;
}

export function createEmptyBoard(rows: number, cols: number): Board {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ count: 0, owner: null })),
  );
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((cell) => ({ count: cell.count, owner: cell.owner })));
}

export function isInBounds(r: number, c: number, rows: number, cols: number): boolean {
  return r >= 0 && r < rows && c >= 0 && c < cols;
}

export function getNeighbors(r: number, c: number, rows: number, cols: number): Coord[] {
  const neighbors: Coord[] = [];
  for (const d of ORTHOGONAL_DIRS) {
    const nr = r + d.r;
    const nc = c + d.c;
    if (isInBounds(nr, nc, rows, cols)) {
      neighbors.push({ r: nr, c: nc });
    }
  }
  return neighbors;
}

export function isValidMove(board: Board, r: number, c: number, playerId: number): boolean {
  if (!isInBounds(r, c, board.length, board[0].length)) return false;
  const cell = board[r][c];
  return cell.owner === null || cell.owner === playerId;
}

export function getValidMoves(board: Board, playerId: number): Coord[] {
  const moves: Coord[] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const owner = board[r][c].owner;
      if (owner === null || owner === playerId) {
        moves.push({ r, c });
      }
    }
  }
  return moves;
}

/**
 * Counts orbs per player across the board.
 */
export function countOrbsByPlayer(board: Board): Map<number, number> {
  const counts = new Map<number, number>();
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const cell = board[r][c];
      if (cell.owner !== null && cell.count > 0) {
        counts.set(cell.owner, (counts.get(cell.owner) ?? 0) + cell.count);
      }
    }
  }
  return counts;
}

/**
 * Checks if all non-eliminated players have placed at least one orb.
 */
export function areAllFirstTurnsComplete(players: PlayerState[]): boolean {
  return players.every((p) => p.eliminated || p.hasPlacedFirstOrb);
}

/**
 * Checks if only a single owner remains on the board (after first turns complete).
 * Returns the winning playerId or null if the game continues.
 */
export function checkSoleWinner(board: Board, allFirstTurnsComplete: boolean): number | null {
  if (!allFirstTurnsComplete) return null;

  let soleOwner: number | null = null;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const cell = board[r][c];
      if (cell.owner !== null && cell.count > 0) {
        if (soleOwner === null) {
          soleOwner = cell.owner;
        } else if (soleOwner !== cell.owner) {
          return null;
        }
      }
    }
  }
  return soleOwner;
}
