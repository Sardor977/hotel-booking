import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: '/',
  plugins: [react()],
  server: {
    proxy: {
      '/health': 'http://127.0.0.1:5080',
      '/stats': 'http://127.0.0.1:5080',
      '/rooms': 'http://127.0.0.1:5080',
      '/reservations': 'http://127.0.0.1:5080',
    },
  },
  build: { outDir: '../dist', emptyOutDir: true },
});
