# AGENTS.md — Chain Reaction Web

This document is the authoritative technical reference for AI agents working on **Chain Reaction Web** (`chain_reaction_web`).

## 1. Project Overview
- **Goal:** A 100% static, zero-backend, GitHub Pages-ready web clone of the abstract strategy board game **Chain Reaction** (`com.BuddyMattEnt.ChainReaction`).
- **Stack:** Vite + TypeScript + HTML5 Canvas + Web Audio API + Vitest.
- **No external runtime dependencies:** All sound effects are synthesized via Web Audio API; icons are inline/local SVGs; fonts fall back cleanly to system UI sans-serif.

## 2. Directory Structure
```text
chain_reaction_web/
├── .github/workflows/deploy.yml  # CI: test + build + deploy ./dist to GitHub Pages
├── public/
│   ├── favicon.svg               # SVG favicon
│   ├── icon-192.svg              # PWA icon (192x192)
│   ├── icon-512.svg              # PWA icon (512x512)
│   └── manifest.json             # PWA manifest (standalone dark theme)
├── src/
│   ├── engine/
│   │   ├── types.ts              # Core types: GameConfig, Player, Cell, GamePhase, WaveStep, MoveSnapshot
│   │   ├── rules.ts              # Critical mass, placement validity, player elimination, win checks
│   │   ├── explosion.ts          # BFS wave-by-wave explosion resolver & infinite-loop guard
│   │   ├── ai.ts                 # CPU AI (easy, medium/greedy, hard/heuristic)
│   │   └── game.ts               # State machine, turn rotation, 1-step Undo stack
│   ├── render/
│   │   ├── canvasRenderer.ts     # 60 FPS Canvas renderer (DPR scaling, grid tint, glossy orbs, jiggle, wave flight)
│   │   └── colors.ts             # Curated high-contrast 8-player palette & color interpolation
│   ├── feedback/
│   │   ├── audio.ts              # Web Audio API synthesizer (place pop, escalating combo pitch, win chord)
│   │   └── haptics.ts            # navigator.vibrate wrapper (graceful no-op on unsupported devices)
│   ├── ui/
│   │   ├── controls.ts           # HUD, setup modal, player color customization, keyboard/touch handlers
│   │   └── styles.css            # Dark-mode minimalist styles & responsive layout
│   └── main.ts                   # Application entry point wiring engine <-> renderer <-> audio/UI
├── tests/
│   ├── explosion.test.ts         # BFS wave & 1-player infinite-loop guard tests
│   ├── game.test.ts              # State machine, elimination & 1-step undo tests
│   └── ai.test.ts                # AI move validity & difficulty heuristic tests
├── AGENTS.md                     # This file
├── index.html                    # Entry HTML with Open Graph meta tags & PWA links
├── LICENSE                       # MIT License
├── package.json
├── tsconfig.json
├── vite.config.ts                # Uses base: './' for GitHub Pages subpath compatibility
└── README.md
```

## 3. Core Game Rules & Invariants
1. **Grid Sizes:**
   - Standard: `9 × 6` (9 rows × 6 cols)
   - HD / Large: `15 × 10` (15 rows × 10 cols)
   - Custom: `5–18` rows × `4–12` cols
2. **Critical Mass:**
   - `criticalMass(r, c, rows, cols) = 4 - (isTopOrBottom ? 1 : 0) - (isLeftOrRight ? 1 : 0)`
   - Corner = `2`, Edge = `3`, Interior = `4`.
3. **Placement Validity:**
   - A move at `(r, c)` by `playerId` is valid iff `cell.owner === null || cell.owner === playerId`.
   - Input is **strictly locked** unless `phase === 'AWAITING_INPUT'`.
4. **First-Turn Grace Period & Elimination:**
   - Each player tracks `hasPlacedFirstOrb: boolean`.
   - A player with `0` orbs is only marked `eliminated = true` once **all** initially active players have completed at least 1 turn (`allFirstTurnsComplete`).
5. **BFS Wave Explosion & Infinite-Loop Guard (`src/engine/explosion.ts`):**
   - Explosions resolve **wave-by-wave** (breadth-first queue).
   - Within a single wave, all cells in `waveQueue` explode simultaneously:
     - `cell.count -= criticalMass(r, c)` (preserves over-stacked excess if multiple neighbors exploded into it in the same wave).
     - If `cell.count <= 0`, `cell.count = 0` and `cell.owner = null`.
     - Each orthogonal neighbor `(nr, nc)` receives `+1` orb and converts to `playerId`.
     - Neighbors reaching `count >= criticalMass` are deduplicated into `nextWaveQueue`.
   - **CRITICAL INVARIANT:** After **every** wave, if `allFirstTurnsComplete` is true, count distinct owners on the board with `count > 0`. If `distinctOwners.size <= 1`, **terminate the BFS loop immediately** and declare the sole remaining owner the winner (`GAME_OVER`). Never allow a cascade to run indefinitely once only 1 player remains.
6. **1-Step Undo:**
   - Snapshot (`board`, `players`, `currentPlayerIndex`, `lastMove`) is saved before each move.
   - Undo is enabled **only** when `phase === 'AWAITING_INPUT'` and a snapshot exists; it is **disabled** once `GAME_OVER` is reached.
   - In PvCPU mode, Undo reverts back to the human player's previous turn.

## 4. Rendering, Audio & Haptics
- **60 FPS Canvas (`src/render/canvasRenderer.ts`):**
  - Uses `ResizeObserver` + `devicePixelRatio` so any grid fits cleanly without clipping on mobile or desktop.
  - Grid lines smoothly interpolate to the active player's color.
  - Last-move cell displays a decaying highlight pulse.
  - Orb wobble/rotation speed scales with `count / criticalMass`:
    - `1` orb: calm drift
    - `2` orbs: moderate wobble
    - `count === criticalMass - 1`: rapid vibration signaling imminent explosion
  - Wave flight interpolates orbs from exploding cells to orthogonal neighbors over `140ms` (`WAVE_DURATION_MS`).
- **Audio (`src/feedback/audio.ts`):**
  - Pure Web Audio API synthesis (`AudioContext` unlocked on first user gesture).
  - Escalating pitch on consecutive explosion waves (`baseFreq * 2^(min(waveIndex, 12) / 12)`).
- **Haptics (`src/feedback/haptics.ts`):**
  - Uses `navigator.vibrate?.(...)`, safely ignored when unsupported.

## 5. Commands
- `npm install` — Install dev dependencies (Vite, TypeScript, Vitest)
- `npm run dev` — Start local dev server
- `npm test` — Run all Vitest unit tests (`tests/*.test.ts`)
- `npm run build` — Type-check (`tsc --noEmit`) and build static `/dist` bundle
- `npm run preview` — Preview built `/dist` locally
