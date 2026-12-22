import type { AIDifficulty, GameConfig, GameMode, PlayerConfig } from '../engine/types';
import { DEFAULT_PLAYER_PALETTE } from '../render/colors';

export interface SetupDraft {
  mode: GameMode;
  difficulty: AIDifficulty;
  playerCount: number;
  rows: number;
  cols: number;
  gridPreset: 'standard' | 'hd' | 'custom';
  colors: string[];
}

export class SetupController {
  private modal: HTMLElement;
  private closeBtn: HTMLButtonElement;
  private startBtn: HTMLButtonElement;
  private modeBtns: NodeListOf<HTMLButtonElement>;
  private diffRow: HTMLElement;
  private diffBtns: NodeListOf<HTMLButtonElement>;
  private playerCountRange: HTMLInputElement;
  private playerCountVal: HTMLElement;
  private playerColorsList: HTMLElement;
  private gridBtns: NodeListOf<HTMLButtonElement>;
  private customSliders: HTMLElement;
  private rowsRange: HTMLInputElement;
  private colsRange: HTMLInputElement;
  private rowsVal: HTMLElement;
  private colsVal: HTMLElement;

  public draft: SetupDraft = {
    mode: 'local',
    difficulty: 'medium',
    playerCount: 2,
    rows: 9,
    cols: 6,
    gridPreset: 'standard',
    colors: [...DEFAULT_PLAYER_PALETTE],
  };

  private onStart: (config: GameConfig) => void;

  constructor(onStart: (config: GameConfig) => void) {
    this.onStart = onStart;
    this.modal = document.getElementById('setup-modal')!;
    this.closeBtn = document.getElementById('btn-close-setup') as HTMLButtonElement;
    this.startBtn = document.getElementById('btn-start-game') as HTMLButtonElement;
    this.modeBtns = this.modal.querySelectorAll('[data-mode]');
    this.diffRow = document.getElementById('cpu-difficulty-row')!;
    this.diffBtns = this.modal.querySelectorAll('[data-diff]');
    this.playerCountRange = document.getElementById('player-count-range') as HTMLInputElement;
    this.playerCountVal = document.getElementById('player-count-val')!;
    this.playerColorsList = document.getElementById('player-colors-list')!;
    this.gridBtns = this.modal.querySelectorAll('[data-grid]');
    this.customSliders = document.getElementById('custom-grid-sliders')!;
    this.rowsRange = document.getElementById('rows-range') as HTMLInputElement;
    this.colsRange = document.getElementById('cols-range') as HTMLInputElement;
    this.rowsVal = document.getElementById('rows-val')!;
    this.colsVal = document.getElementById('cols-val')!;

    this.bindEvents();
    this.renderColorPickers();
  }

  public open(canClose = true): void {
    this.closeBtn.hidden = !canClose;
    this.modal.hidden = false;
  }

  public close(): void {
    this.modal.hidden = true;
  }

  public buildConfig(): GameConfig {
    const players: PlayerConfig[] = [];
    for (let i = 0; i < this.draft.playerCount; i++) {
      const isCPU = this.draft.mode === 'cpu' && i > 0;
      players.push({
        id: i + 1,
        name: isCPU ? `CPU ${i}` : `Player ${i + 1}`,
        color: this.draft.colors[i] ?? DEFAULT_PLAYER_PALETTE[i % DEFAULT_PLAYER_PALETTE.length],
        isCPU,
        difficulty: this.draft.difficulty,
      });
    }
    return {
      rows: this.draft.rows,
      cols: this.draft.cols,
      mode: this.draft.mode,
      players,
    };
  }

  private bindEvents(): void {
    this.closeBtn.addEventListener('click', () => this.close());

    this.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode as GameMode;
        this.draft.mode = mode;
        this.modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.diffRow.hidden = mode !== 'cpu';
        this.renderColorPickers();
      });
    });

    this.diffBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.draft.difficulty = btn.dataset.diff as AIDifficulty;
        this.diffBtns.forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    this.playerCountRange.addEventListener('input', () => {
      this.draft.playerCount = Number(this.playerCountRange.value);
      this.playerCountVal.textContent = String(this.draft.playerCount);
      this.renderColorPickers();
    });

    this.gridBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.grid as 'standard' | 'hd' | 'custom';
        this.draft.gridPreset = preset;
        this.gridBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.customSliders.hidden = preset !== 'custom';
        if (preset === 'standard') {
          this.draft.rows = 9;
          this.draft.cols = 6;
        } else if (preset === 'hd') {
          this.draft.rows = 15;
          this.draft.cols = 10;
        }
        this.rowsRange.value = String(this.draft.rows);
        this.colsRange.value = String(this.draft.cols);
        this.rowsVal.textContent = String(this.draft.rows);
        this.colsVal.textContent = String(this.draft.cols);
      });
    });

    this.rowsRange.addEventListener('input', () => {
      this.draft.rows = Number(this.rowsRange.value);
      this.rowsVal.textContent = String(this.draft.rows);
    });

    this.colsRange.addEventListener('input', () => {
      this.draft.cols = Number(this.colsRange.value);
      this.colsVal.textContent = String(this.draft.cols);
    });

    this.startBtn.addEventListener('click', () => {
      this.close();
      this.onStart(this.buildConfig());
    });
  }

  private renderColorPickers(): void {
    this.playerColorsList.innerHTML = '';
    for (let i = 0; i < this.draft.playerCount; i++) {
      const isCPU = this.draft.mode === 'cpu' && i > 0;
      const item = document.createElement('label');
      item.className = 'player-color-item';

      const nameSpan = document.createElement('span');
      nameSpan.textContent = isCPU ? `CPU ${i}` : `Player ${i + 1}`;

      const input = document.createElement('input');
      input.type = 'color';
      input.value = this.draft.colors[i];
      input.setAttribute('aria-label', `${nameSpan.textContent} orb color`);
      input.addEventListener('input', () => {
        this.draft.colors[i] = input.value;
      });

      item.append(nameSpan, input);
      this.playerColorsList.appendChild(item);
    }
  }
}
