import { defineConfig } from "vite";

// Tek derleme hem web (OBS tarayıcı kaynağı, Lumni'ye gömme) hem masaüstü (Electron file://) için:
// göreli yollar şart (base "./").
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  server: { port: 5199 },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
} as never);
