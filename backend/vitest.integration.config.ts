import { defineConfig } from 'vitest/config';

/** Tests d'intégration : vraie API NestJS + vraie base PostgreSQL (npm run test:integration). */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    include: ['test/**/*.int-spec.ts'],
    globalSetup: ['test/preparer-base.ts'],
    fileParallelism: false, // les fichiers partagent la même base
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
