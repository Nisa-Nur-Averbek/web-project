import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Geliştirmede /api ve /uploads istekleri backend'e yönlendirilir (aynı origin => çerez sorunsuz çalışır).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
  },
});
