import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
  test: {
    exclude: ['two-player-ai/**', 'node_modules/**', 'dist/**'],
  },
});
