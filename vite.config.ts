import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  css: { preprocessorOptions: { scss: { quietDeps: true } } },
  server: { port: 8080, strictPort: true },
  preview: { port: 8080, strictPort: true },
});
