import { resolveMoveWaves } from './explosion';
import {
  areAllFirstTurnsComplete,
  cloneBoard,
  countOrbsByPlayer,
  createEmptyBoard,
  isValidMove,
} from './rules';
import type {
  Board,
  GameConfig,
  GamePhase,
  MoveSnapshot,
  PlayerState,
  WaveStep,
} from './types';

export class GameEngine {
  public config: GameConfig;
  public phase: GamePhase = 'SETUP';
  public board: Board;
  public players: PlayerState[] = [];
  public currentPlayerIndex = 0;
  public winnerId: number | null = null;
  public lastMove: { r: number; c: number; playerId: number } | null = null;

  private undoSnapshot: MoveSnapshot | null = null;

  constructor(config: GameConfig) {
    this.config = config;
    this.board = createEmptyBoard(config.rows, config.cols);
    this.initPlayers(config);
  }

  private initPlayers(config: GameConfig): void {
    this.players = config.players.map((p) => ({
      ...p,
      hasPlacedFirstOrb: false,
      eliminated: false,
      orbCount: 0,
    }));
  }

  public startNewGame(config: GameConfig = this.config): void {
    this.config = config;
    this.board = createEmptyBoard(config.rows, config.cols);
    this.initPlayers(config);
    this.currentPlayerIndex = 0;
    this.winnerId = null;
    this.lastMove = null;
    this.undoSnapshot = null;
    this.phase = this.players[0]?.isCPU ? 'AI_THINKING' : 'AWAITING_INPUT';
  }

  public get currentPlayer(): PlayerState {
    return this.players[this.currentPlayerIndex];
  }

  public canUndo(): boolean {
    return this.phase === 'AWAITING_INPUT' && this.undoSnapshot !== null;
  }

  public canPlaceAt(r: number, c: number): boolean {
    if (this.phase !== 'AWAITING_INPUT' && this.phase !== 'AI_THINKING') return false;
    return isValidMove(this.board, r, c, this.currentPlayer.id);
  }

  /**
   * Executes a move at (r, c) for the current player and returns the
   * wave-by-wave resolution steps for animation.
   */
  public applyMove(r: number, c: number): WaveStep[] {
    const player = this.currentPlayer;
    if (!isValidMove(this.board, r, c, player.id)) {
      return [];
    }

    // Save 1-step Undo snapshot before human moves (or before any move in local mode)
    if (!player.isCPU) {
      this.undoSnapshot = {
        board: cloneBoard(this.board),
        players: this.players.map((p) => ({ ...p })),
        currentPlayerIndex: this.currentPlayerIndex,
        lastMove: this.lastMove ? { ...this.lastMove } : null,
      };
    }

    player.hasPlacedFirstOrb = true;
    this.lastMove = { r, c, playerId: player.id };

    const allFirstDone = areAllFirstTurnsComplete(this.players);
    const result = resolveMoveWaves(this.board, r, c, player.id, allFirstDone);

    this.board = result.finalBoard;
    this.syncOrbCountsAndEliminations(allFirstDone);

    if (result.winnerId !== null) {
      this.winnerId = result.winnerId;
      this.undoSnapshot = null; // Undo disabled once win state is reached
      this.phase = 'GAME_OVER';
    } else if (result.waves.length > 0) {
      this.phase = 'RESOLVING_WAVE';
    } else {
      this.advanceTurn();
    }

    return result.waves;
  }

  /**
   * Called by the controller once wave animations finish.
   */
  public finishWaveResolution(): void {
    if (this.winnerId !== null) {
      this.phase = 'GAME_OVER';
      return;
    }
    this.advanceTurn();
  }

  private syncOrbCountsAndEliminations(allFirstDone: boolean): void {
    const counts = countOrbsByPlayer(this.board);
    for (const p of this.players) {
      p.orbCount = counts.get(p.id) ?? 0;
      if (allFirstDone && p.orbCount === 0) {
        p.eliminated = true;
      }
    }

    if (allFirstDone) {
      const alive = this.players.filter((p) => !p.eliminated);
      if (alive.length === 1) {
        this.winnerId = alive[0].id;
      }
    }
  }

  private advanceTurn(): void {
    const total = this.players.length;
    for (let offset = 1; offset <= total; offset++) {
      const idx = (this.currentPlayerIndex + offset) % total;
      if (!this.players[idx].eliminated) {
        this.currentPlayerIndex = idx;
        this.phase = this.players[idx].isCPU ? 'AI_THINKING' : 'AWAITING_INPUT';
        return;
      }
    }
    this.phase = 'GAME_OVER';
  }

  /**
   * Restores the previous snapshot (1-step Undo). Disabled in GAME_OVER.
   */
  public undo(): boolean {
    if (!this.canUndo() || !this.undoSnapshot) return false;

    this.board = cloneBoard(this.undoSnapshot.board);
    this.players = this.undoSnapshot.players.map((p) => ({ ...p }));
    this.currentPlayerIndex = this.undoSnapshot.currentPlayerIndex;
    this.lastMove = this.undoSnapshot.lastMove ? { ...this.undoSnapshot.lastMove } : null;
    this.winnerId = null;
    this.undoSnapshot = null;
    this.phase = 'AWAITING_INPUT';
    return true;
  }
}
