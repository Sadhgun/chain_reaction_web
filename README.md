# Chain Reaction (Web)

[![Deploy to GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Live%20Demo-22D3EE?style=flat-square&logo=github)](https://YOUR_USERNAME.github.io/chain_reaction_web/)
[![License: MIT](https://img.shields.io/badge/License-MIT-4ADE80.svg?style=flat-square)](./LICENSE)

A minimalist, 100% static web clone of the abstract strategy board game **Chain Reaction**, built with **Vite + TypeScript + HTML5 Canvas + Web Audio API**.

## Features
- **2–8 Players** in Local Pass-and-Play mode, or **Player vs. CPU** (Easy, Medium/Greedy, Hard/Heuristic).
- **Grid Sizes:** Standard (`9 × 6`), HD/Large (`15 × 10`), and Custom (`5–18` × `4–12`) with responsive DPI-aware scaling.
- **Wave-by-Wave Chain Reactions:** Smooth 60 FPS breadth-first explosion cascades with immediate win termination when one player conquers the board.
- **Visual & Tactile Polish:** Dark-mode canvas, active-player tinted grid lines, criticality-based orb wobble/vibration, last-move highlight, synthesized Web Audio API sound effects, and `navigator.vibrate` haptics.
- **Accessibility & PWA:** Full mouse, touch, and keyboard navigation (Arrow keys + `Enter`/`Space`, `U` to Undo, `R` for Setup) plus `manifest.json` for home-screen installation.

## Game Rules
1. Players take turns placing an orb in an **empty cell** or a cell **already owned by their color**.
2. Each cell has a **Critical Mass** equal to its number of orthogonal neighbors:
   - **Corner:** 2 orbs
   - **Edge:** 3 orbs
   - **Interior:** 4 orbs
3. When a cell reaches critical mass, it **explodes**, sending 1 orb to each orthogonal neighbor and converting them to the exploding player's color.
4. Once every player has placed at least one orb, anyone reduced to `0` orbs is eliminated. The last player standing wins!

## Local Setup
```bash
npm install
npm run dev      # Start local dev server
npm test         # Run Vitest unit tests
npm run build    # Build static /dist bundle
npm run preview  # Preview production build
```

## Screenshots
> _Add gameplay screenshots here after deployment._
