import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The web deployment sets /MyAI-music/ explicitly; desktop and local builds stay at /.
  base: process.env.VITE_BASE_PATH || "/",
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" },
});
