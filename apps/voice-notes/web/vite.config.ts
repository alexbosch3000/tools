// Vite build and Vitest configuration. The build lands in dist/, which Maven packages in the jar.
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { sourcemap: true },
  server: { proxy: { '/api': 'http://localhost:8080' } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // Dates are shown in the owner's zone: tests pin it.
    env: { TZ: 'Europe/Paris' },
  },
})
