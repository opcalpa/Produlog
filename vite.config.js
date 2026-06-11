import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5003,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      // @imgly/background-removal imports onnxruntime-web/webgpu but ships
      // 25+ MB wasm files that exceed Cloudflare Pages' 25 MiB per-file
      // limit. We externalize so Rollup leaves the imports as runtime —
      // matches the behavior that succeeded on every prior prod build
      // (Vite ≤5 silently warned + externalized). The cutout feature
      // degrades gracefully at runtime — same state prod has been in.
      external: [/^onnxruntime-web/],
    },
  },
});
