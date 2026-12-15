import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development, the browser only talks to Vite (port 5173).
// Vite forwards every /api request to Express (port 5000), so the frontend
// and backend share one origin: no CORS problems and cookies just work.
//
// strictPort: if 5173 is already taken (usually by a Vite that is still running in another
// terminal), Vite stops with "Port 5173 is already in use" instead of silently moving to 5174.
// See README.md, "Port already in use", for how to find and stop the old process.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    open: true, // opens http://localhost:5173 in your default browser on "npm run dev"
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      // Milestone 6 (chat) will add:
      // '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
})
