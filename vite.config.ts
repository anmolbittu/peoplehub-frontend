import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * PeopleHub Vite configuration.
 *
 * React:
 * Handles React/TSX compilation.
 *
 * Tailwind:
 * Processes Tailwind CSS v4 utilities and @apply rules.
 */
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  server: {
    port: 5173,
  },
});