import { defineConfig } from 'vite';

export default defineConfig({
  base: '/chain_reaction_web/',
  css: {
    postcss: {
      plugins: [],
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});