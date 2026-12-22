import { defineConfig } from 'vitest/config';

// Trzy zestawy testów: kod Node (Worker i shared), strona (jsdom) i reguły architektury.
export default defineConfig({
  test: {
    projects: [
      {
        extends: false,
        test: {
          name: 'worker',
          environment: 'node',
          include: ['worker/src/**/*.test.ts', 'shared/src/**/*.test.ts'],
        },
      },
      {
        // Konfiguracja Vite strony (wtyczka React) jest ta sama co przy budowaniu.
        extends: './web/vite.config.ts',
        test: {
          name: 'web',
          environment: 'jsdom',
          include: ['web/src/**/*.test.{ts,tsx}'],
          setupFiles: ['web/src/testing/setup.ts'],
        },
      },
      {
        extends: false,
        test: {
          name: 'architecture',
          environment: 'node',
          include: ['architecture/**/*.test.ts'],
        },
      },
    ],
  },
});
