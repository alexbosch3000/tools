// Routes of the application, type-checked, with hash history so that every route is served by index.html.
import { createHashHistory, createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router'
import { AppShell } from '../components/AppShell.tsx'
import { Empty } from '../components/ui.tsx'
import { CapturePage } from '../features/capture/CapturePage.tsx'
import { InboxPage } from '../features/inbox/InboxPage.tsx'
import { NotePage } from '../features/notes/NotePage.tsx'
import { ThemesPage } from '../features/themes/ThemesPage.tsx'
import { ThemePage } from '../features/themes/ThemePage.tsx'
import { SettingsPage } from '../features/settings/SettingsPage.tsx'

const root = createRootRoute({
  component: () => <AppShell><Outlet /></AppShell>,
  notFoundComponent: () => <Empty>Cette page n'existe pas.</Empty>,
})

const routes = [
  createRoute({ getParentRoute: () => root, path: '/', component: CapturePage }),
  createRoute({ getParentRoute: () => root, path: '/a-trier', component: InboxPage }),
  createRoute({ getParentRoute: () => root, path: '/notes/$noteId', component: NotePage }),
  createRoute({ getParentRoute: () => root, path: '/themes', component: ThemesPage }),
  createRoute({ getParentRoute: () => root, path: '/themes/$themeId', component: ThemePage }),
  createRoute({ getParentRoute: () => root, path: '/reglages', component: SettingsPage }),
] as const

export const router = createRouter({
  routeTree: root.addChildren(routes),
  history: createHashHistory(),
  defaultPreload: 'intent',
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
