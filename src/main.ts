import './ui/styles.css';
import { chooseAIMove } from './engine/ai';
import { GameEngine } from './engine/game';
import { areAllFirstTurnsComplete, cloneBoard } from './engine/rules';
import type { Coord, GameConfig } from './engine/types';
import { HapticsEngine } from './feedback/haptics';
import { SoundEngine } from './feedback/audio';
import { CanvasRenderer } from './render/canvasRenderer';
import { SetupController } from './ui/controls';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const boardContainer = document.getElementById('board-container') as HTMLElement;
const turnDot = document.getElementById('turn-dot') as HTMLElement;
const turnLabel = document.getElementById('turn-label') as HTMLElement;
const scoreboardEl = document.getElementById('scoreboard') as HTMLElement;

const btnUndo = document.getElementById('btn-undo') as HTMLButtonElement;
const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
const btnHaptics = document.getElementById('btn-haptics') as HTMLButtonElement;
const btnSetup = document.getElementById('btn-setup') as HTMLButtonElement;

const winModal = document.getElementById('win-modal') as HTMLElement;
const winBadge = document.getElementById('win-badge') as HTMLElement;
const winTitle = document.getElementById('win-title') as HTMLElement;
const btnRematch = document.getElementById('btn-rematch') as HTMLButtonElement;
const btnWinSetup = document.getElementById('btn-win-setup') as HTMLButtonElement;

const sound = new SoundEngine();
const haptics = new HapticsEngine();

let engine: GameEngine;
let renderer: CanvasRenderer;
let setup: SetupController;
let kbCursor: Coord = { r: 0, c: 0 };
let aiTimer: number | null = null;

function syncHUD(): void {
  const player = engine.currentPlayer;
  turnDot.style.backgroundColor = player.color;
  turnDot.style.color = player.color;
  turnLabel.textContent =
    engine.phase === 'AI_THINKING' ? `${player.name} thinking...` : `${player.name}'s Turn`;

  btnUndo.disabled = !engine.canUndo();

  scoreboardEl.innerHTML = '';
  for (const p of engine.players) {
    const chip = document.createElement('span');
    chip.className = 'score-chip';
    if (p.id === player.id && engine.phase !== 'GAME_OVER') chip.classList.add('active');
    if (p.eliminated) chip.classList.add('eliminated');

    const swatch = document.createElement('span');
    swatch.className = 'score-swatch';
    swatch.style.backgroundColor = p.color;

    const text = document.createElement('span');
    text.textContent = `${p.orbCount}`;

    chip.append(swatch, text);
    scoreboardEl.appendChild(chip);
  }
}

function showWinModal(): void {
  const winner = engine.players.find((p) => p.id === engine.winnerId);
  if (!winner) return;
  winBadge.style.backgroundColor = winner.color;
  winBadge.style.color = winner.color;
  winTitle.textContent = `${winner.name} Wins!`;
  winModal.hidden = false;
  sound.playWin();
  haptics.win();
}

function resizeBoard(): void {
  const rect = boardContainer.getBoundingClientRect();
  renderer.resize(rect.width, rect.height, engine.config.rows, engine.config.cols);
}

async function handleMove(r: number, c: number): Promise<void> {
  if (!engine.canPlaceAt(r, c)) return;

  sound.unlock();
  sound.playPlace();
  haptics.place();

  // Capture pre-move board for wave animation starting point
  const preMoveBoard = cloneBoard(engine.board);
  const playerId = engine.currentPlayer.id;
  preMoveBoard[r][c].count += 1;
  preMoveBoard[r][c].owner = playerId;

  const waves = engine.applyMove(r, c);
  renderer.triggerLastMovePulse();
  syncHUD();

  if (waves.length > 0) {
    let prevBoard = preMoveBoard;
    for (const wave of waves) {
      sound.playExplosion(wave.waveIndex);
      haptics.explode();
      await renderer.startWaveAnimation(wave.explosions, prevBoard);
      prevBoard = wave.boardAfter;
    }
    engine.finishWaveResolution();
    syncHUD();
  }

  if (engine.phase === 'GAME_OVER') {
    showWinModal();
    return;
  }

  if (engine.phase === 'AI_THINKING') {
    scheduleAITurn();
  }
}

function scheduleAITurn(): void {
  if (aiTimer !== null) window.clearTimeout(aiTimer);
  aiTimer = window.setTimeout(() => {
    aiTimer = null;
    if (engine.phase !== 'AI_THINKING') return;
    const p = engine.currentPlayer;
    const allFirst = areAllFirstTurnsComplete(engine.players);
    const move = chooseAIMove(engine.board, p.id, p.difficulty, allFirst);
    void handleMove(move.r, move.c);
  }, 240);
}

function startNewGame(config: GameConfig): void {
  if (aiTimer !== null) {
    window.clearTimeout(aiTimer);
    aiTimer = null;
  }
  winModal.hidden = true;
  kbCursor = { r: 0, c: 0 };
  engine.startNewGame(config);
  resizeBoard();
  syncHUD();

  if (engine.phase === 'AI_THINKING') {
    scheduleAITurn();
  }
}

function init(): void {
  setup = new SetupController((config) => startNewGame(config));
  engine = new GameEngine(setup.buildConfig());

  renderer = new CanvasRenderer(canvas, () => ({
    board: engine.board,
    players: engine.players,
    activeColor: engine.currentPlayer.color,
    lastMove: engine.lastMove,
    canInteract: engine.phase === 'AWAITING_INPUT',
  }));

  engine.startNewGame();
  resizeBoard();
  syncHUD();
  renderer.start();

  // Show setup modal on initial load so user can pick 2-8 players or CPU immediately
  setup.open(true);

  const observer = new ResizeObserver(() => resizeBoard());
  observer.observe(boardContainer);

  // Pointer & touch input
  canvas.addEventListener('pointermove', (e) => {
    renderer.setHover(renderer.screenToCell(e.clientX, e.clientY));
  });
  canvas.addEventListener('pointerleave', () => {
    renderer.setHover(null);
  });
  canvas.addEventListener('click', (e) => {
    if (engine.phase !== 'AWAITING_INPUT') return;
    const cell = renderer.screenToCell(e.clientX, e.clientY);
    if (cell) {
      renderer.setKeyboardFocus(null);
      void handleMove(cell.r, cell.c);
    }
  });

  // Keyboard accessibility
  window.addEventListener('keydown', (e) => {
    if (!winModal.hidden || !document.getElementById('setup-modal')!.hidden) {
      if (e.key === 'Escape') {
        setup.close();
      }
      return;
    }

    if (e.key === 'u' || e.key === 'U') {
      if (engine.undo()) syncHUD();
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      setup.open(true);
      return;
    }

    if (engine.phase !== 'AWAITING_INPUT') return;

    const { rows, cols } = engine.config;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      kbCursor = { r: (kbCursor.r - 1 + rows) % rows, c: kbCursor.c };
      renderer.setKeyboardFocus(kbCursor);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      kbCursor = { r: (kbCursor.r + 1) % rows, c: kbCursor.c };
      renderer.setKeyboardFocus(kbCursor);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      kbCursor = { r: kbCursor.r, c: (kbCursor.c - 1 + cols) % cols };
      renderer.setKeyboardFocus(kbCursor);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      kbCursor = { r: kbCursor.r, c: (kbCursor.c + 1) % cols };
      renderer.setKeyboardFocus(kbCursor);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (document.activeElement === canvas) {
        e.preventDefault();
        renderer.setKeyboardFocus(kbCursor);
        void handleMove(kbCursor.r, kbCursor.c);
      }
    }
  });

  // HUD buttons
  btnUndo.addEventListener('click', () => {
    if (engine.undo()) syncHUD();
  });

  btnSound.addEventListener('click', () => {
    sound.enabled = !sound.enabled;
    btnSound.textContent = `Sound: ${sound.enabled ? 'On' : 'Off'}`;
    btnSound.setAttribute('aria-pressed', String(sound.enabled));
    if (sound.enabled) sound.unlock();
  });

  btnHaptics.addEventListener('click', () => {
    haptics.enabled = !haptics.enabled;
    btnHaptics.textContent = `Haptics: ${haptics.enabled ? 'On' : 'Off'}`;
    btnHaptics.setAttribute('aria-pressed', String(haptics.enabled));
  });

  btnSetup.addEventListener('click', () => setup.open(true));
  btnRematch.addEventListener('click', () => startNewGame(engine.config));
  btnWinSetup.addEventListener('click', () => {
    winModal.hidden = true;
    setup.open(true);
  });
}

init();
