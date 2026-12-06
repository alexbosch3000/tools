// Application frame: navigation (sidebar on large screens, bottom bar on phones) and the page area.
import { useSyncExternalStore, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useOutboxSync } from '../app/outbox.ts'
import { useSession } from '../app/useSession.ts'

type Path = '/' | '/a-trier' | '/themes' | '/reglages'

const NAV: { to: Path, label: string, icon: string }[] = [
  { to: '/', label: 'Noter', icon: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3' },
  { to: '/a-trier', label: 'À trier', icon: 'M4 4h16v12H4zM4 12h5l1 2h4l1-2h5' },
  { to: '/themes', label: 'Thèmes', icon: 'M4 6h16M4 12h16M4 18h10' },
  { to: '/reglages', label: 'Réglages', icon: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z' },
]

function subscribeOnline(listener: () => void): () => void {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { username, logout } = useSession()
  useOutboxSync()
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine)
  return (
    <div className="min-h-dvh md:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Aller au contenu
      </a>
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="flex items-center gap-2 px-5 py-5 text-lg font-bold text-accent">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-7 w-7" /> Notes vocales
        </div>
        <nav aria-label="Navigation principale" className="flex-1 space-y-1 px-3">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === '/' }}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-ink-2 hover:bg-surface-2"
              activeProps={{ className: 'bg-accent-soft text-accent', 'aria-current': 'page' }}>
              <Icon path={n.icon} /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 border-t border-line px-4 py-3 text-sm">
          <span className="flex-1 truncate">{username}</span>
          <button type="button" onClick={logout} className="text-xs text-ink-3 hover:text-ink">Déconnexion</button>
        </div>
      </aside>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-28 md:px-8 md:py-8">
        {!online && (
          <p role="status" className="mb-4 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink-2">
            Hors ligne : les notes enregistrées sont gardées sur l’appareil et envoyées au retour du réseau.
          </p>
        )}
        {children}
      </main>

      <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === '/' }}
            className="flex flex-1 flex-col items-center gap-0.5 px-2 py-2 text-[11px] text-ink-3"
            activeProps={{ className: 'text-accent', 'aria-current': 'page' }}>
            <Icon path={n.icon} /> {n.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
