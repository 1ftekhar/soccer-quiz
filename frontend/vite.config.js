import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Dev proxy: the React app calls /api/..., and Vite forwards the request
    // to the FastAPI server, removing the /api prefix:
    //   /api/leaderboard  ->  http://localhost:8000/leaderboard
    // The browser only ever talks to one origin (localhost:5173), so no CORS
    // setup is needed on the backend.
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
