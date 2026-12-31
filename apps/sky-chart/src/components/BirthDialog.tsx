// Birth data form in a modal dialog: date, time, place, time zone handling and a live UTC preview.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { formatOffset, isValidZone, MAX_DATE, MIN_DATE, parseOffset, type ZoneMode } from '../astro/time'
import { formatCoordinate } from '../astro/angles'
import { resolveBirth, validateBirth, type BirthInput, type BirthError } from '../state/birth'
import { legalTimeNotice } from '../state/legalTime'
import { formatUtc } from '../format'
import { LevelTag } from './DataLevels'
import { PlaceSearch, type ChosenPlace } from './PlaceSearch'

interface Props {
  open: boolean
  initial: BirthInput
  onSubmit: (birth: BirthInput) => void
  onClose: () => void
  onExample: () => void
}

const ERRORS: Record<BirthError, string> = {
  date: 'Date ou heure invalide.',
  range: 'La date doit être comprise entre le 1er janvier 1900 et le 31 décembre 2030.',
  place: 'Choisissez un lieu dans la liste ou saisissez des coordonnées.',
  zone: 'Fuseau horaire ou décalage invalide.',
}

let zoneLookup: Promise<(lat: number, lon: number) => string> | null = null

/** Time zone of a coordinate, from timezone-boundary-builder data bundled with tz-lookup (loaded on demand). */
function lookupZone(lat: number, lon: number): Promise<string> {
  zoneLookup ??= import('@photostructure/tz-lookup').then((m) => m.default)
  return zoneLookup.then((f) => f(lat, lon))
}

const ZONES: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []

export function BirthDialog({ open, initial, onSubmit, onClose, onExample }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<BirthInput>(initial)
  const [offsetText, setOffsetText] = useState(initial.zone.kind === 'offset' ? formatOffset(initial.zone.minutes).slice(3) : '+01:00')
  const [submitted, setSubmitted] = useState(false)
  /** The text of the place field differs from the chosen place. */
  const [placePending, setPlacePending] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const update = (patch: Partial<BirthInput>) => setDraft((d) => ({ ...d, ...patch }))
  const choosePlace = (place: ChosenPlace) => {
    update({ placeLabel: place.label, lat: place.lat, lon: place.lon })
    const zoneOfPlace = place.zone ? Promise.resolve(place.zone) : lookupZone(place.lat, place.lon)
    zoneOfPlace.then(
      (zone) => setDraft((d) => (d.lat === place.lat && d.lon === place.lon && d.zone.kind === 'iana' && isValidZone(zone)
        ? { ...d, zone: { kind: 'iana', zone } } : d)),
      () => undefined,
    )
  }
  const setZoneKind = (kind: ZoneMode['kind']) => {
    if (kind === 'iana') update({ zone: { kind, zone: draft.zone.kind === 'iana' ? draft.zone.zone : 'Europe/Paris' } })
    else if (kind === 'offset') update({ zone: { kind, minutes: parseOffset(offsetText) ?? 60 } })
    else update({ zone: { kind } })
  }

  // A text that names no place, or no offset, must not leave the previous one in force.
  const error = validateBirth({
    ...draft,
    ...(placePending ? { lat: NaN, lon: NaN } : {}),
    ...(draft.zone.kind === 'offset' ? { zone: { kind: 'offset', minutes: parseOffset(offsetText) ?? NaN } } : {}),
  })
  const resolved = useMemo(() => (error ? null : resolveBirth(draft)), [draft, error])
  const notice = useMemo(() => (error ? null : legalTimeNotice(draft)), [draft, error])
  const applyNotice = (minutes: number) => {
    setOffsetText(formatOffset(minutes).slice(3))
    update({ zone: { kind: 'offset', minutes } })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (!error) onSubmit(draft)
  }

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="birth-title" onClose={onClose} onCancel={onClose}>
      <form method="dialog" onSubmit={submit} className="dialog__body" noValidate>
        <header className="dialog__header">
          <h2 id="birth-title">Données de naissance</h2>
          <LevelTag level={0} />
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer">×</button>
        </header>

        <div className="field">
          <label htmlFor="birth-name">Nom ou libellé <span className="muted">(facultatif)</span></label>
          <input id="birth-name" type="text" maxLength={80} value={draft.name} onChange={(e) => update({ name: e.target.value })} />
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="birth-date">Date</label>
            <input id="birth-date" type="date" min={MIN_DATE} max={MAX_DATE} required value={draft.date}
              onChange={(e) => update({ date: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="birth-time">Heure locale</label>
            <input id="birth-time" type="time" required value={draft.time} disabled={draft.timeUnknown}
              onChange={(e) => update({ time: e.target.value })} />
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={draft.timeUnknown}
            onChange={(e) => update({ timeUnknown: e.target.checked, time: e.target.checked ? '12:00' : draft.time })} />
          Heure inconnue (calcul à midi, maisons et Ascendant non significatifs)
        </label>

        <div className="field">
          <label htmlFor="birth-place">Lieu de naissance</label>
          <PlaceSearch value={draft.placeLabel} onChange={choosePlace} onPending={setPlacePending} />
          <p className="field__hint">
            {!placePending && Number.isFinite(draft.lat) && Number.isFinite(draft.lon) ? `${formatCoordinate(draft.lat, 'N', 'S')}, ${formatCoordinate(draft.lon, 'E', 'O')} · ` : ''}
            liste GeoNames : villes de plus de 15 000 habitants dans le monde, plus de 1 000 en pays francophones.
          </p>
        </div>

        <fieldset className="field">
          <legend>Heure légale</legend>
          <div className="segmented" role="radiogroup" aria-label="Mode de fuseau">
            <button type="button" role="radio" aria-checked={draft.zone.kind === 'iana'} onClick={() => setZoneKind('iana')}>Fuseau historique</button>
            <button type="button" role="radio" aria-checked={draft.zone.kind === 'offset'} onClick={() => setZoneKind('offset')}>Décalage manuel</button>
            <button type="button" role="radio" aria-checked={draft.zone.kind === 'lmt'} onClick={() => setZoneKind('lmt')}>Heure solaire locale</button>
          </div>
          {draft.zone.kind === 'iana' && (
            <>
              <label htmlFor="birth-zone" className="sr-only">Fuseau horaire</label>
              <select id="birth-zone" value={draft.zone.zone} onChange={(e) => update({ zone: { kind: 'iana', zone: e.target.value } })}>
                {(ZONES.includes(draft.zone.zone) ? ZONES : [draft.zone.zone, ...ZONES]).map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
              <p className="field__hint">Détecté d’après le lieu. Heures d’été et changements historiques viennent de la base IANA.{draft.date !== '' && draft.date < '1970-01-01' && ' Avant 1970, elle ne garantit que l’heure de la ville qui donne son nom au fuseau : ailleurs, une région a pu suivre une autre heure.'}</p>
            </>
          )}
          {draft.zone.kind === 'offset' && (
            <>
              <label htmlFor="birth-offset">Décalage par rapport à UTC (ex. +02:00, -05:00)</label>
              <input id="birth-offset" type="text" inputMode="numeric" value={offsetText}
                onChange={(e) => {
                  setOffsetText(e.target.value)
                  const minutes = parseOffset(e.target.value)
                  if (minutes !== null) update({ zone: { kind: 'offset', minutes } })
                }} />
              <p className="field__hint">Utile quand l’heure légale de l’époque diffère de la base (guerre, régions annexées).</p>
            </>
          )}
          {draft.zone.kind === 'lmt' && (
            <p className="field__hint">Heure du méridien local : 4 minutes par degré de longitude, usage courant avant l’heure légale (France avant 1891).</p>
          )}
        </fieldset>

        <div className="preview" aria-live="polite">
          {resolved ? (
            <>
              <p><strong>Instant calculé :</strong> {formatUtc(resolved.utcMs)} ({formatOffset(resolved.offsetMinutes)})</p>
              {notice && (
                <>
                  <p className="warning">{notice.text}</p>
                  <button type="button" className="button" onClick={() => applyNotice(notice.minutes)}>Utiliser {formatOffset(notice.minutes)}</button>
                </>
              )}
              {resolved.skipped && <p className="warning">Cette heure n’a pas existé (passage à l’heure d’été) : l’instant retenu suit le saut d’horloge. Vérifiez l’heure ou utilisez un décalage manuel.</p>}
              {resolved.ambiguous && <p className="warning">Cette heure a existé deux fois (retour à l’heure d’hiver) : la première occurrence est retenue. Utilisez un décalage manuel pour la seconde.</p>}
            </>
          ) : (submitted || draft.date) && error ? <p className="warning">{ERRORS[error]}</p> : null}
        </div>

        <footer className="dialog__footer">
          <button type="button" className="button button--ghost" onClick={onExample}>Voir un exemple</button>
          <span className="spacer" />
          <button type="button" className="button" onClick={onClose}>Annuler</button>
          <button type="submit" className="button button--primary" disabled={Boolean(error)}>Calculer le thème</button>
        </footer>
      </form>
    </dialog>
  )
}
