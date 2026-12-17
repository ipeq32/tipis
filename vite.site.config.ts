import { defineConfig } from "vite";

// Sitenin canlı sahnesi: tek dosya ES modülü → site/public/js/sahne.js (CSS içinde, dışa bağımlılık yok).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "site/public/js",
    emptyOutDir: false,
    target: "es2022",
    rollupOptions: {
      input: "src/site/sahne.ts",
      output: { entryFileNames: "sahne.js", format: "es", inlineDynamicImports: true },
    },
  },
});
