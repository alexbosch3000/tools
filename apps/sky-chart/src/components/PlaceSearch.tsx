// Birth place combobox: searches the bundled place list (loaded on first use) or accepts typed coordinates.
import { useEffect, useId, useRef, useState } from 'react'
import { parseCoordinates, parsePlaces, placeLabel, searchPlaces, type PlaceEntry } from '../astro/places'
import { formatCoordinate } from '../astro/angles'

export interface ChosenPlace {
  label: string
  lat: number
  lon: number
  /** Time zone, when the list knows better than a lookup by coordinates. */
  zone?: string
}

let placesPromise: Promise<PlaceEntry[]> | null = null

function loadPlaces(): Promise<PlaceEntry[]> {
  placesPromise ??= import('virtual:cities').then((m) => parsePlaces(m.default))
  return placesPromise
}

interface Option {
  key: string
  label: string
  detail: string
  place: ChosenPlace
}

interface Props {
  /** Label of the chosen place. */
  value: string
  onChange: (place: ChosenPlace) => void
  /** Called with true while the text differs from the chosen place: it names no place until an option is chosen. */
  onPending: (pending: boolean) => void
}

export function PlaceSearch({ value, onChange, onPending }: Props) {
  const [query, setQuery] = useState(value)
  const [places, setPlaces] = useState<PlaceEntry[] | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    loadPlaces().then((p) => { if (alive) setPlaces(p) }, () => { if (alive) setPlaces([]) })
    return () => { alive = false }
  }, [])

  const coordinates = parseCoordinates(query)
  const options: Option[] = []
  if (coordinates) {
    options.push({
      key: 'coords',
      label: `Coordonnées ${formatCoordinate(coordinates.lat, 'N', 'S')}, ${formatCoordinate(coordinates.lon, 'E', 'O')}`,
      detail: 'position saisie',
      place: { label: `${formatCoordinate(coordinates.lat, 'N', 'S')}, ${formatCoordinate(coordinates.lon, 'E', 'O')}`, ...coordinates },
    })
  }
  if (places && query !== value) {
    for (const p of searchPlaces(places, query)) {
      options.push({
        key: `${p.name}|${p.country}|${p.region}|${p.lat}`,
        label: placeLabel(p),
        detail: `${formatCoordinate(p.lat, 'N', 'S')}, ${formatCoordinate(p.lon, 'E', 'O')}`,
        place: { label: placeLabel(p), lat: p.lat, lon: p.lon, zone: p.zone },
      })
    }
  }

  const choose = (option: Option) => {
    setQuery(option.place.label)
    setOpen(false)
    onPending(false)
    onChange(option.place)
  }

  return (
    <div className="combobox">
      <input
        ref={inputRef}
        id="birth-place"
        type="text"
        role="combobox"
        aria-expanded={open && options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="Ville, ou coordonnées (48.85, 2.35)"
        value={query}
        onChange={(e) => { setQuery(e.target.value); onPending(e.target.value !== value); setOpen(true); setActive(0) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, options.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
          if (e.key === 'Enter' && open && options[active]) { e.preventDefault(); choose(options[active]) }
          // Escape closes the list first: without this, the browser would close the dialog that holds the field.
          if (e.key === 'Escape' && open && options.length > 0) { e.preventDefault(); setOpen(false) }
        }}
      />
      {open && options.length > 0 && (
        <ul id={listId} role="listbox" className="combobox__list">
          {options.map((o, i) => (
            <li key={o.key} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              className={i === active ? 'is-active' : undefined}
              onMouseDown={(e) => { e.preventDefault(); choose(o) }}
              onMouseEnter={() => setActive(i)}>
              <span>{o.label}</span>
              <span className="muted">{o.detail}</span>
            </li>
          ))}
        </ul>
      )}
      {places === null && query !== value && query.length >= 2 && <p className="field__hint">Chargement de la liste des lieux…</p>}
      {places !== null && query !== value && query.length >= 2 && options.length === 0 && (
        <p className="field__hint">Aucun lieu trouvé. Essayez une ville proche, ou saisissez des coordonnées.</p>
      )}
    </div>
  )
}
