// Settings: effective configuration of the engines, backup download and restore, password, sign-out.
import { useState } from 'react'
import { api, unwrap } from '../../api/client.ts'
import { useStatus } from '../../app/queries.ts'
import { useAction } from '../../app/useAction.ts'
import { signIn, useSession } from '../../app/useSession.ts'
import { RestoreUpload } from '../../components/RestoreUpload.tsx'
import { Badge, Button, Card, ErrorMessage, Field, Loading, PageHeader } from '../../components/ui.tsx'

const MODES = { OFF: 'désactivée', MANUAL: 'à la demande', AUTO: 'automatique' } as const

function Status() {
  const status = useStatus()
  if (status.isPending) return <Loading lines={2} />
  if (status.isError) return <ErrorMessage error={status.error} />
  const { transcription, ai, maxAudioSeconds, audioRetentionDays } = status.data
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      <dt className="text-ink-3">Transcription</dt>
      <dd>
        {!transcription.configured ? <Badge>Non configurée</Badge> : transcription.available
          ? <Badge className="bg-accent-soft text-accent">Disponible</Badge>
          : <Badge className="bg-danger-soft text-danger">Injoignable : les notes attendent</Badge>}
        <span className="ml-2 text-ink-2">Whisper {transcription.model}, sur le serveur</span>
      </dd>
      <dt className="text-ink-3">IA</dt>
      <dd>
        {ai.enabled
          ? <>
              <Badge className="bg-accent-soft text-accent">Activée</Badge>
              <span className="ml-2 text-ink-2">{ai.model}, effort {ai.effort}</span>
              <ul className="mt-1 text-ink-2">
                <li>Clarification : {MODES[ai.clarify]} ; thème : {MODES[ai.classify]}, si le classement local ne trouve rien</li>
                <li>{ai.redact ? 'Courriels, téléphones, IBAN et cartes masqués avant envoi' : 'Données personnelles envoyées telles quelles'}</li>
                <li>{ai.callsToday} appel(s) aujourd’hui sur {ai.maxCallsPerDay}</li>
              </ul>
            </>
          : <><Badge>Désactivée</Badge><span className="ml-2 text-ink-2">aucune note ne quitte le serveur</span></>}
      </dd>
      <dt className="text-ink-3">Durée maximale</dt>
      <dd>{Math.round(maxAudioSeconds / 60)} min par enregistrement</dd>
      <dt className="text-ink-3">Enregistrements</dt>
      <dd>{audioRetentionDays === 0 ? 'effacés dès la transcription' : `conservés ${audioRetentionDays} jours après la transcription`}</dd>
    </dl>
  )
}

function PasswordForm() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' })
  const change = useAction(() => unwrap(api().POST('/api/auth/password', { body: form })), {
    inline: true, success: 'Mot de passe modifié : vos autres appareils sont déconnectés.',
    onSuccess: (session) => { signIn(session); setForm({ currentPassword: '', newPassword: '' }) },
  })
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); change.mutate(undefined) }}>
      <Field label="Mot de passe actuel">
        <input className="input" type="password" autoComplete="current-password" required value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
      </Field>
      <Field label="Nouveau mot de passe" hint="8 caractères au moins.">
        <input className="input" type="password" autoComplete="new-password" required minLength={8} value={form.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
      </Field>
      <ErrorMessage error={change.error} />
      <Button type="submit" disabled={change.isPending}>Changer le mot de passe</Button>
    </form>
  )
}

function Backup() {
  const download = useAction(async () => {
    const blob = await unwrap(api().GET('/api/admin/backup', { parseAs: 'blob' })) as Blob
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `voice-notes-${new Date().toISOString().slice(0, 10)}.db`
    link.click()
    URL.revokeObjectURL(link.href)
  })
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">La sauvegarde contient tout le carnet : compte, thèmes, notes et enregistrements conservés.</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => download.mutate(undefined)} disabled={download.isPending}>Télécharger une sauvegarde</Button>
        <RestoreUpload path="/api/admin/restore" label="Restaurer une sauvegarde"
          confirmation="Toutes les données actuelles seront remplacées par celles de la sauvegarde." />
      </div>
    </div>
  )
}

export function SettingsPage() {
  const { username, logout } = useSession()
  return (
    <>
      <PageHeader title="Réglages" subtitle={`Connecté en tant que ${username}`}
        actions={<Button onClick={logout}>Déconnexion</Button>} />
      <div className="space-y-4">
        <Card title="Fonctionnement"><Status /></Card>
        <Card title="Sauvegarde"><Backup /></Card>
        <Card title="Mot de passe"><PasswordForm /></Card>
      </div>
    </>
  )
}
