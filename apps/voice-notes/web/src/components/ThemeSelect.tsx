// Choice of a theme among the active ones, by name.
import type { Schemas } from '../api/client.ts'
import { Select } from './ui.tsx'

interface Props {
  themes: Schemas['Theme'][]
  value: number | null
  onChange: (id: number | null) => void
  placeholder?: string
  label: string
}

export function ThemeSelect({ themes, value, onChange, placeholder = 'Choisir un thème', label }: Props) {
  const options = Object.fromEntries(themes.filter((t) => !t.archived || t.id === value).map((t) => [String(t.id), t.name]))
  return (
    <Select aria-label={label} options={options} value={value === null ? '' : String(value)} placeholder={placeholder}
      onChange={(id) => onChange(id === '' ? null : Number(id))} />
  )
}
