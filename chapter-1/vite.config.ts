import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));
const pages = [here("chapters.html"), ...[1, 2, 3, 4, 5, 6].map((n) => here(`../chapter-${n}/index.html`))];

export default defineConfig({
  root: here("../"),
  appType: "mpa",
  publicDir: here("public"),
  cacheDir: here("node_modules/.vite"),
  // All clients use the same Three.js installation, including its example modules.
  resolve: {
    alias: [
      { find: /^three$/, replacement: here("node_modules/three/build/three.module.js") },
      { find: /^three\//, replacement: here("node_modules/three/") },
    ],
  },
  optimizeDeps: { entries: pages },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: here("dist"),
    rollupOptions: { input: pages },
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});
