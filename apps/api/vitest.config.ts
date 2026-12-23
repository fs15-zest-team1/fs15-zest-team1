import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    env: {
      DATABASE_URL: 'postgres://zest:zest@localhost:5432/zest',
      WEB_URL: 'http://localhost:3000',
      JWT_ACCESS_SECRET: 'test-secret-at-least-32-characters-long',
    },
  },
});
