import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/read-preview.ts'],
      thresholds: { lines: 80, branches: 70, functions: 80, statements: 80 },
    },
  },
});
