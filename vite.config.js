import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';

// A stable id for THIS build. Prefer the git short hash; fall back to a
// timestamp when git isn't available (e.g. a tarball build). Injected into the
// client as import.meta.env.VITE_BUILD_ID and written to /version.json so an
// open tab can notice when a newer build has shipped (see useVersionCheck).
function resolveBuildId() {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString().trim();
  } catch {
    return `t${Date.now()}`;
  }
}
const BUILD_ID = resolveBuildId();

// Emits /version.json into the build output so the running app can poll it.
// Dev has no version.json (the fetch 404s and the hint stays silent), which is
// correct — you don't nag yourself to reload during local dev.
function emitVersionJson() {
  return {
    name: 'produlog-version-json',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ v: BUILD_ID }),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), emitVersionJson()],
  define: {
    'import.meta.env.VITE_BUILD_ID': JSON.stringify(BUILD_ID),
  },
  server: {
    port: 5003,
    strictPort: true,
    // /api/* are Cloudflare Pages functions; Vite has none, so locally every read of a site
    // (Hämta från sajten, logga, berättelse) got a 404 and came back empty (Calle 2026-11-13,
    // goatlane.com i profillådan). The dev server borrows production's. The e2e server turns
    // this off (playwright.config.js) so a test never reaches a real shop.
    proxy: process.env.PRODULOG_NO_API_PROXY ? undefined : {
      '/api': { target: 'https://getprodulog.com', changeOrigin: true, secure: true },
    },
  },
  build: {
    // @imgly/background-removal dynamically imports onnxruntime-web. We used to
    // externalize it (to dodge Cloudflare Pages' 25 MiB per-file limit), but
    // that left a bare `import("onnxruntime-web")` in the output that the
    // browser can't resolve — so the cutout engine (Remove background AND the
    // AI Studio backdrop) failed 100% of the time in prod and hung the tab.
    // In onnxruntime-web 1.21 (pinned by @imgly 1.7) the largest wasm is
    // ~22.8 MiB, under CF's per-file limit, and @imgly loads its wasm from its
    // own CDN anyway — so we bundle it normally and the specifier resolves.
    chunkSizeWarningLimit: 30000,
  },
});
