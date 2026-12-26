import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves this project from /MyAI-music/, local and desktop builds use /.
  base: process.env.GITHUB_ACTIONS === "true" ? "/MyAI-music/" : "/",
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" },
});