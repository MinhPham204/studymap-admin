import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(process.cwd(), 'app') },
  },
  test: {
    include: ['app/**/*.test.ts'],
  },
});
