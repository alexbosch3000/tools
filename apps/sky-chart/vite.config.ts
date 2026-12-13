// Vite build and Vitest configuration.
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { citiesPlugin } from './scripts/cities-plugin.js'
import { cspPlugin } from './scripts/csp-plugin.js'

// BASE_PATH is the public path the app is served from:
//   "/"           container image and local development (default)
//   "/<repo>/"    GitHub Pages project site
export default defineConfig({
  plugins: [react(), citiesPlugin(), cspPlugin()],
  base: process.env.BASE_PATH || '/',
  build: {
    sourcemap: true,
    // The place list (about 1.2 MB, loaded on the first search) and Three.js are lazy chunks on purpose.
    chunkSizeWarningLimit: 1600,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.js', 'e2e/**/*.test.js'],
    // Local time arithmetic is tested against explicit IANA zones; the host zone must not leak in.
    env: { TZ: 'UTC' },
  },
})
