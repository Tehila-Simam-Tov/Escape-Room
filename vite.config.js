import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative paths: the build works on GitHub Pages under any repository name, and from a local folder.
  base: "./",
  plugins: [react()],
});
