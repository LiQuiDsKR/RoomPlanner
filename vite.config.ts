import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base so the build works on GitHub Pages (/RoomPlanner/) and any other path.
export default defineConfig({
  base: './',
  plugins: [react()],
})
