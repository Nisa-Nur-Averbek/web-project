import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    fileParallelism: false, // testler tek bir test veritabanını paylaşır
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
