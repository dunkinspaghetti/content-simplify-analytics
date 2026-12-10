import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The app is static: the engines run in the browser (D-46, D-53), so there is no server route.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Wave 02.2 mockups live at /mockups/ as a second page, so the Stage 07c styles stay out of them.
  build: { rollupOptions: { input: { main: "index.html", mockups: "mockups/index.html" } } },
});
