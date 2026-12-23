import { resolve } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        // AK map standalone demo for the 12/27 playtest fallback; CJ integration may drop it.
        mapDemo: resolve(__dirname, 'map-demo.html'),
      },
    },
  },
});
