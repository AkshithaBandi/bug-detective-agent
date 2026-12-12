import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The FastAPI backend runs at http://127.0.0.1:8000.
// In dev, requests to /api/* are proxied to it (the "/api" prefix is stripped),
// so the browser never makes a cross-origin call and CORS is not needed.
// e.g. fetch('/api/debug')  ->  http://127.0.0.1:8000/debug
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        timeout: 300000,
        proxyTimeout: 300000,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        timeout: 300000,
        proxyTimeout: 300000,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
