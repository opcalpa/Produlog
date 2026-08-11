// Shared harness plumbing for the design-eval phases (design-lint + design-judge):
// a reuse-or-spawn Vite dev server and a Playwright browser launcher that mirrors
// playwright.config.js — system Chrome locally (no ~150MB browser download; the
// box is disk-tight), Playwright's bundled chromium in CI.

import { spawn } from 'node:child_process';

async function isUp(url) {
  try {
    await fetch(url, { method: 'GET' });
    return true;
  } catch {
    return false;
  }
}

// Reuse a dev server if one already answers on the port (and never kill it);
// otherwise spawn `npm run dev` and return a killer. The DEV server is required
// (not `vite preview`) because /__preview/catalog is gated on import.meta.env.DEV.
export async function ensureServer(port) {
  const url = `http://localhost:${port}`;

  if (await isUp(url)) {
    return { url, spawned: false, kill: () => {} };
  }

  const proc = spawn(
    'npm',
    ['run', 'dev', '--', '--port', String(port), '--strictPort'],
    { stdio: 'ignore', detached: false }
  );

  for (let i = 0; i < 240; i++) {
    if (await isUp(url)) {
      return {
        url,
        spawned: true,
        kill: () => {
          try {
            proc.kill();
          } catch {
            /* already gone */
          }
        },
      };
    }
    await new Promise((r) => setTimeout(r, 500));
  }

  try {
    proc.kill();
  } catch {
    /* ignore */
  }
  throw new Error(`vite dev did not come up on ${url} within 120s`);
}

// Launch headless Chromium. Locally reuse installed Chrome (channel:'chrome');
// in CI use Playwright's bundled build. Falls back to bundled if system Chrome
// isn't present.
export async function launchBrowser() {
  const { chromium } = await import('playwright');
  const opts = process.env.CI ? {} : { channel: 'chrome' };
  try {
    return await chromium.launch(opts);
  } catch (err) {
    if (!process.env.CI) {
      // System Chrome missing → try the bundled build.
      try {
        return await chromium.launch();
      } catch {
        /* fall through to original error */
      }
    }
    throw err;
  }
}
