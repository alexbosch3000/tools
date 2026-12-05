// Screens shown before the application: first-run setup, login, server unreachable.
import { useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api, unwrap } from '../../api/client.ts'
import { signIn } from '../../app/useSession.ts'
import { RestoreUpload } from '../../components/RestoreUpload.tsx'
import { Button, ErrorMessage, Field } from '../../components/ui.tsx'

function Frame({ title, intro, children }: { title: string, intro?: ReactNode, children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="card w-full max-w-md space-y-4 p-6">
        <div className="flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-9 w-9" />
          <h1 className="text-xl font-bold">{title}</h1>
        </div>
        {intro && <p className="text-sm text-ink-2">{intro}</p>}
        {children}
      </div>
    </main>
  )
}

function Credentials({ form, setForm, newPassword }:
  { form: { username: string, password: string }, setForm: (f: { username: string, password: string }) => void, newPassword: boolean }) {
  return (
    <>
      <Field label="Identifiant" hint={newPassword ? '3 à 32 caractères : lettres, chiffres, point, tiret.' : undefined}>
        <input className="input" autoComplete="username" required pattern={newPassword ? '[a-zA-Z0-9._\\-]{3,32}' : undefined}
          value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
      </Field>
      <Field label="Mot de passe" hint={newPassword ? '8 caractères au moins.' : undefined}>
        <input className="input" type="password" autoComplete={newPassword ? 'new-password' : 'current-password'} required
          minLength={newPassword ? 8 : undefined} value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </Field>
    </>
  )
}

export function SetupPage() {
  const [form, setForm] = useState({ username: '', password: '' })
  const setup = useMutation({ mutationFn: () => unwrap(api().POST('/api/setup', { body: form })), onSuccess: signIn })
  return (
    <Frame title="Bienvenue" intro="Créez votre compte : vous serez le seul à accéder à ces notes.">
      <form onSubmit={(e) => { e.preventDefault(); setup.mutate() }} className="space-y-4">
        <Credentials form={form} setForm={setForm} newPassword />
        <ErrorMessage error={setup.error} />
        <Button type="submit" variant="primary" className="w-full" disabled={setup.isPending}>Créer le compte</Button>
      </form>
      <div className="space-y-2 border-t border-line pt-4">
        <p className="text-sm text-ink-2">Ou restaurer une sauvegarde de voice-notes (fichier .db) :</p>
        <RestoreUpload path="/api/setup/restore" label="Restaurer une sauvegarde" />
      </div>
    </Frame>
  )
}

export function LoginPage() {
  const [form, setForm] = useState({ username: '', password: '' })
  const login = useMutation({ mutationFn: () => unwrap(api().POST('/api/auth/login', { body: form })), onSuccess: signIn })
  return (
    <Frame title="Connexion">
      <form onSubmit={(e) => { e.preventDefault(); login.mutate() }} className="space-y-4">
        <Credentials form={form} setForm={setForm} newPassword={false} />
        <ErrorMessage error={login.error} />
        <Button type="submit" variant="primary" className="w-full" disabled={login.isPending}>Se connecter</Button>
      </form>
    </Frame>
  )
}

export function Unreachable({ error, retry }: { error: Error, retry: () => void }) {
  return (
    <Frame title="Serveur injoignable">
      <ErrorMessage error={error} />
      <Button variant="primary" onClick={retry}>Réessayer</Button>
    </Frame>
  )
}
