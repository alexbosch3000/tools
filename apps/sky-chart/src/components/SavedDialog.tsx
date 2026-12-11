// Saved charts: open, delete, save the current one; all kept in this browser only.
import { useEffect, useRef } from 'react'
import type { BirthInput } from '../state/birth'
import type { SavedChart } from '../state/storage'

interface Props {
  saved: readonly SavedChart[]
  current: BirthInput
  onOpen: (birth: BirthInput) => void
  onSave: () => void
  onDelete: (id: string) => void
  onClose: () => void
}

const same = (a: BirthInput, b: BirthInput) => JSON.stringify(a) === JSON.stringify(b)

export function SavedDialog({ saved, current, onOpen, onSave, onDelete, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  const alreadySaved = saved.some((s) => same(s.birth, current))

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="saved-title" onClose={onClose} onCancel={onClose}>
      <div className="dialog__body">
        <header className="dialog__header">
          <h2 id="saved-title">Thèmes enregistrés</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer">×</button>
        </header>
        <p className="muted">Les thèmes restent dans ce navigateur (stockage local) : ils ne sont envoyés nulle part.</p>
        <button type="button" className="button button--primary" disabled={alreadySaved} onClick={onSave}>
          {alreadySaved ? 'Thème courant déjà enregistré' : `Enregistrer « ${current.name || current.placeLabel} »`}
        </button>
        {saved.length === 0 ? <p className="muted">Aucun thème enregistré.</p> : (
          <ul className="saved-list">
            {saved.map((s) => (
              <li key={s.id} className={same(s.birth, current) ? 'is-current' : undefined}>
                <div>
                  <strong>{s.birth.name || 'Sans nom'}</strong>
                  <span className="muted">{s.birth.date} {s.birth.timeUnknown ? '(heure inconnue)' : s.birth.time} · {s.birth.placeLabel}</span>
                </div>
                <button type="button" className="button" onClick={() => onOpen(s.birth)}>Ouvrir</button>
                <button type="button" className="button button--ghost" onClick={() => onDelete(s.id)} aria-label={`Supprimer ${s.birth.name || s.birth.date}`}>Supprimer</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  )
}
