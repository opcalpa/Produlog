import { defineConfig } from 'vitest/config';

// Unit tests for the two bug classes that have actually cost us in prod:
//   1. cardColumns' header heuristics — the "two images of the data" class
//      (a name/SKU/price pick that disagrees between modules). Hit 4 times.
//   2. cloudStorage + syncFromCloud — the data-loss class (a save that is
//      silently dropped, or a cloud snapshot that overwrites newer local work).
//
// Deliberately NOT a broad suite: most of this codebase still changes shape,
// and tests on moving code are a tax, not a guard. See BACKLOG readiness-tests-ci.
//
// Why vitest and not `node --test` (which tests/*.test.mjs uses): cloudStorage
// reads `import.meta.env` and imports the Supabase client at module scope. Only
// a Vite-aware runner can load that without refactoring a data-critical file.
// The edge-function guards stay on `node --test` on purpose — that job installs
// zero dependencies and runs in under a second, and a security gate should not
// be able to fail because an npm install did.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node',
    setupFiles: ['tests/unit/setup.js'],
    // Pinned so the module-scope reads in cloudStorage are deterministic and
    // never depend on whichever .env file happens to be present.
    env: {
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
    },
  },
});
