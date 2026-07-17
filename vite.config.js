import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5003,
    strictPort: true,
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
