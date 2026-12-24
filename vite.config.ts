import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Single-file output, so the game can be hosted as one self-contained HTML page.
export default defineConfig({ base: "./", plugins: [react(), viteSingleFile()], test: { testTimeout: 60000 }, build: { outDir: "dist", target: "es2020" } });
