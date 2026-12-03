import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const API_ORIGIN = process.env.API_ORIGIN ?? 'http://127.0.0.1:8010'
const apiProxy = {
  '/api': { target: API_ORIGIN },
  '/sanctum': { target: API_ORIGIN },
  '/storage': { target: API_ORIGIN },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Dev: the SPA and Laravel look like one origin, so Sanctum's session cookie just works.
  // Production does the same with Nginx (see README).
  server: { port: 5173, strictPort: true, proxy: apiProxy },
  preview: { port: 4173, proxy: apiProxy },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // React gets its own chunk; otherwise the bundler folds it into whichever chunk uses it
          // first (it ended up inside "webgl", making every page preload three.js).
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react'
          // Everything WebGL loads lazily with the scene, after the HTML has painted.
          if (/[\\/]node_modules[\\/](three|three-stdlib|three-mesh-bvh|@react-three|postprocessing|maath|camera-controls|troika)/.test(id)) {
            return 'webgl'
          }
          if (id.includes('gsap') || id.includes('lenis')) return 'motion'
        },
      },
    },
  },
})
