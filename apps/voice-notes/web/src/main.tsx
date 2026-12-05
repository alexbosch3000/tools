// Entry point: providers for server state, feedback, session and routing; the offline service worker.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { queryClient } from './app/queryClient.ts'
import { FeedbackProvider } from './app/feedback.tsx'
import { SessionGate } from './app/session.tsx'
import { router } from './app/router.tsx'
import './index.css'

// Only the production build: in development Vite serves modules that the worker must not cache.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js') })
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <FeedbackProvider>
        <SessionGate>
          <RouterProvider router={router} />
        </SessionGate>
      </FeedbackProvider>
    </QueryClientProvider>
  </StrictMode>,
)
