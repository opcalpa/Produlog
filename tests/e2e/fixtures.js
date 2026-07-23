import { test as base, expect } from '@playwright/test';

// Every smoke test fails on an uncaught page exception — that is the point of
// the safety net. Known-benign noise is filtered.
const IGNORED = [
  /ResizeObserver loop/i,
  /Failed to fetch/i,
  /NetworkError/i,
  /Load failed/i,
];

export const test = base.extend({
  // (param named `run`, not `use`, so eslint's react-hooks rule doesn't misfire)
  page: async ({ page }, run) => {
    const errors = [];
    page.on('pageerror', (err) => {
      const text = String(err?.message || err);
      if (!IGNORED.some((re) => re.test(text))) errors.push(text);
    });
    await run(page);
    expect(errors, 'uncaught page errors').toEqual([]);
  },
});

export { expect };
