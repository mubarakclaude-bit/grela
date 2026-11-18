import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 800, // three.js WebGL renderer, lazy-loaded after first paint
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        technical: resolve(import.meta.dirname, 'technical.html'),
        dashboard: resolve(import.meta.dirname, 'dashboard/index.html'),
      },
    },
  },
});
