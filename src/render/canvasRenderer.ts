import { criticalMass } from '../engine/rules';
import type { Board, Coord, ExplosionEvent, PlayerState } from '../engine/types';
import { darken, hexToRgb, lerpColor, lighten, rgba, type RGB } from './colors';

export const WAVE_DURATION_MS = 145;

export interface ActiveWaveAnim {
  explosions: ExplosionEvent[];
  startTime: number;
  duration: number;
  preWaveBoard: Board;
}

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private cellSize = 48;
  private offsetX = 0;
  private offsetY = 0;
  private rows = 9;
  private cols = 6;

  private currentGridRgb: RGB = { r: 255, g: 59, b: 92 };
  private targetGridRgb: RGB = { r: 255, g: 59, b: 92 };

  private lastMovePulseStart = 0;
  private hoverCoord: Coord | null = null;
  private keyboardFocusCoord: Coord | null = null;

  private activeWave: ActiveWaveAnim | null = null;
  private rafId: number | null = null;

  private getState: () => {
    board: Board;
    players: PlayerState[];
    activeColor: string;
    lastMove: { r: number; c: number; playerId: number } | null;
    canInteract: boolean;
  };

  constructor(
    canvas: HTMLCanvasElement,
    getState: () => {
      board: Board;
      players: PlayerState[];
      activeColor: string;
      lastMove: { r: number; c: number; playerId: number } | null;
      canInteract: boolean;
    },
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.getState = getState;
  }

  public start(): void {
    if (this.rafId !== null) return;
    const loop = (now: number) => {
      this.render(now);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(containerWidth: number, containerHeight: number, rows: number, cols: number): void {
    this.rows = rows;
    this.cols = cols;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    const pad = 16;
    const availW = Math.max(120, containerWidth - pad * 2);
    const availH = Math.max(120, containerHeight - pad * 2);

    this.cellSize = Math.floor(Math.min(availW / cols, availH / rows));
    const boardW = this.cellSize * cols;
    const boardH = this.cellSize * rows;

    const cssW = boardW + pad * 2;
    const cssH = boardH + pad * 2;

    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);

    this.offsetX = pad;
    this.offsetY = pad;
  }

  public screenToCell(clientX: number, clientY: number): Coord | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left - this.offsetX;
    const y = clientY - rect.top - this.offsetY;
    const c = Math.floor(x / this.cellSize);
    const r = Math.floor(y / this.cellSize);
    if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return null;
    return { r, c };
  }

  public setHover(coord: Coord | null): void {
    this.hoverCoord = coord;
  }

  public setKeyboardFocus(coord: Coord | null): void {
    this.keyboardFocusCoord = coord;
  }

  public triggerLastMovePulse(): void {
    this.lastMovePulseStart = performance.now();
  }

  public startWaveAnimation(explosions: ExplosionEvent[], preWaveBoard: Board): Promise<void> {
    return new Promise((resolve) => {
      const startTime = performance.now();
      this.activeWave = {
        explosions,
        startTime,
        duration: WAVE_DURATION_MS,
        preWaveBoard,
      };

      const check = () => {
        if (!this.activeWave) {
          resolve();
          return;
        }
        if (performance.now() - startTime >= WAVE_DURATION_MS) {
          this.activeWave = null;
          resolve();
          return;
        }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
  }

  private render(now: number): void {
    const state = this.getState();
    const { players, activeColor, lastMove, canInteract } = state;
    const board = this.activeWave ? this.activeWave.preWaveBoard : state.board;

    this.targetGridRgb = hexToRgb(activeColor);
    this.currentGridRgb = lerpColor(this.currentGridRgb, this.targetGridRgb, 0.14);

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const totalW = this.canvas.width / this.dpr;
    const totalH = this.canvas.height / this.dpr;
    ctx.clearRect(0, 0, totalW, totalH);

    const boardW = this.cols * this.cellSize;
    const boardH = this.rows * this.cellSize;

    // Subtle board backdrop
    ctx.fillStyle = '#0e1118';
    this.roundRect(ctx, this.offsetX, this.offsetY, boardW, boardH, 10);
    ctx.fill();

    // Hover & keyboard focus highlights
    if (canInteract && this.hoverCoord) {
      const { r, c } = this.hoverCoord;
      const cell = board[r]?.[c];
      if (cell) {
        ctx.fillStyle = rgba(this.currentGridRgb, 0.08);
        ctx.fillRect(
          this.offsetX + c * this.cellSize,
          this.offsetY + r * this.cellSize,
          this.cellSize,
          this.cellSize,
        );
      }
    }

    if (canInteract && this.keyboardFocusCoord) {
      const { r, c } = this.keyboardFocusCoord;
      ctx.strokeStyle = rgba(this.currentGridRgb, 0.85);
      ctx.lineWidth = 2;
      ctx.strokeRect(
        this.offsetX + c * this.cellSize + 2,
        this.offsetY + r * this.cellSize + 2,
        this.cellSize - 4,
        this.cellSize - 4,
      );
    }

    // Last-move highlight (decaying pulse + subtle persistent ring)
    if (lastMove) {
      const lx = this.offsetX + lastMove.c * this.cellSize;
      const ly = this.offsetY + lastMove.r * this.cellSize;
      const player = players.find((p) => p.id === lastMove.playerId);
      const lmRgb = hexToRgb(player?.color ?? activeColor);

      const elapsed = now - this.lastMovePulseStart;
      const pulseAlpha = elapsed < 1200 ? (1 - elapsed / 1200) * 0.35 : 0;
      if (pulseAlpha > 0) {
        ctx.fillStyle = rgba(lmRgb, pulseAlpha);
        ctx.fillRect(lx, ly, this.cellSize, this.cellSize);
      }

      ctx.strokeStyle = rgba(lmRgb, 0.45);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx + 3, ly + 3, this.cellSize - 6, this.cellSize - 6);
    }

    // Dynamic tinted grid lines
    ctx.strokeStyle = rgba(this.currentGridRgb, 0.38);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let r = 0; r <= this.rows; r++) {
      const y = this.offsetY + r * this.cellSize;
      ctx.moveTo(this.offsetX, y);
      ctx.lineTo(this.offsetX + boardW, y);
    }
    for (let c = 0; c <= this.cols; c++) {
      const x = this.offsetX + c * this.cellSize;
      ctx.moveTo(x, this.offsetY);
      ctx.lineTo(x, this.offsetY + boardH);
    }
    ctx.stroke();

    // Outer border glow
    ctx.strokeStyle = rgba(this.currentGridRgb, 0.72);
    ctx.lineWidth = 2;
    this.roundRect(ctx, this.offsetX, this.offsetY, boardW, boardH, 10);
    ctx.stroke();

    // Build player color lookup
    const colorMap = new Map<number, RGB>();
    for (const p of players) {
      colorMap.set(p.id, hexToRgb(p.color));
    }

    // Exploding cells set (skip drawing static orbs in cells mid-explosion)
    const explodingKeys = new Set<number>();
    if (this.activeWave) {
      for (const exp of this.activeWave.explosions) {
        explodingKeys.add(exp.from.r * this.cols + exp.from.c);
      }
    }

    // Draw stationary orbs
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (explodingKeys.has(r * this.cols + c)) continue;
        const cell = board[r]?.[c];
        if (!cell || cell.count <= 0 || cell.owner === null) continue;

        const rgb = colorMap.get(cell.owner) ?? { r: 255, g: 255, b: 255 };
        const cm = criticalMass(r, c, this.rows, this.cols);
        this.drawCellOrbs(ctx, r, c, cell.count, cm, rgb, now);
      }
    }

    // Draw flying wave orbs
    if (this.activeWave) {
      const rawT = Math.min(1, (now - this.activeWave.startTime) / this.activeWave.duration);
      const easeT = 1 - Math.pow(1 - rawT, 3); // easeOutCubic
      const orbRadius = Math.max(5, this.cellSize * 0.19);

      for (const exp of this.activeWave.explosions) {
        const rgb = colorMap.get(exp.playerId) ?? { r: 255, g: 255, b: 255 };
        const fx = this.offsetX + (exp.from.c + 0.5) * this.cellSize;
        const fy = this.offsetY + (exp.from.r + 0.5) * this.cellSize;

        for (const target of exp.targets) {
          const tx = this.offsetX + (target.c + 0.5) * this.cellSize;
          const ty = this.offsetY + (target.r + 0.5) * this.cellSize;
          const cx = fx + (tx - fx) * easeT;
          const cy = fy + (ty - fy) * easeT;
          this.drawGlossyOrb(ctx, cx, cy, orbRadius, rgb);
        }
      }
    }

    ctx.restore();
  }

  private drawCellOrbs(
    ctx: CanvasRenderingContext2D,
    r: number,
    c: number,
    count: number,
    cm: number,
    rgb: RGB,
    now: number,
  ): void {
    const centerX = this.offsetX + (c + 0.5) * this.cellSize;
    const centerY = this.offsetY + (r + 0.5) * this.cellSize;
    const orbRadius = Math.max(5, this.cellSize * 0.19);
    const t = now * 0.001;

    // Criticality determines rotation speed & vibration amplitude
    const criticality = Math.min(1, count / Math.max(1, cm - 1));
    const isImminent = count >= cm - 1;

    let jitterX = 0;
    let jitterY = 0;
    if (isImminent) {
      const amp = Math.max(1.2, this.cellSize * 0.038);
      jitterX = Math.sin(t * 36 + r * 3.1 + c * 1.7) * amp;
      jitterY = Math.cos(t * 41 + r * 1.9 + c * 2.3) * amp;
    } else if (count >= 2) {
      const amp = Math.max(0.5, this.cellSize * 0.015);
      jitterX = Math.sin(t * 14 + r + c) * amp;
      jitterY = Math.cos(t * 16 + r * 2 + c) * amp;
    }

    const rotSpeed = count === 1 ? 0.8 : count === 2 ? 2.2 : 4.2;
    const baseAngle = t * rotSpeed + (r * 0.7 + c * 1.1);

    if (count === 1) {
      const drift = this.cellSize * 0.03 * criticality;
      const x = centerX + Math.cos(baseAngle) * drift + jitterX;
      const y = centerY + Math.sin(baseAngle) * drift + jitterY;
      this.drawGlossyOrb(ctx, x, y, orbRadius, rgb);
      return;
    }

    const spread = this.cellSize * (count === 2 ? 0.17 : 0.19);
    const visibleCount = Math.min(count, 4);
    for (let i = 0; i < visibleCount; i++) {
      const angle = baseAngle + (i * Math.PI * 2) / visibleCount;
      const x = centerX + Math.cos(angle) * spread + jitterX;
      const y = centerY + Math.sin(angle) * spread + jitterY;
      this.drawGlossyOrb(ctx, x, y, orbRadius * 0.92, rgb);
    }
  }

  private drawGlossyOrb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    rgb: RGB,
  ): void {
    const hi = lighten(rgb, 0.72);
    const lo = darken(rgb, 0.52);

    ctx.save();
    ctx.shadowColor = rgba(rgb, 0.45);
    ctx.shadowBlur = radius * 0.65;

    const grad = ctx.createRadialGradient(
      x - radius * 0.32,
      y - radius * 0.32,
      radius * 0.1,
      x,
      y,
      radius,
    );
    grad.addColorStop(0, rgba(hi, 1));
    grad.addColorStop(0.45, rgba(rgb, 1));
    grad.addColorStop(1, rgba(lo, 1));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
