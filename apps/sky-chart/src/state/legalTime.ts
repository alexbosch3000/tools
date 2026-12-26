// Legal time of the French places that did not follow the clocks of Paris, the only ones its time zone records.
import { formatOffset, parseLocalDateTime, zonedToUtc } from '../astro/time'
import type { BirthInput } from './birth'

export interface LegalTimeNotice {
  text: string
  /** Offset from UTC to use instead, in minutes. */
  minutes: number
}

/** German from 1871 to 1918: Moselle, Bas-Rhin, Haut-Rhin. */
const ANNEXED = ['57', '67', '68']
/** Departments south of the demarcation line of June 1940, or crossed by it. */
const UNOCCUPIED = [
  '01', '03', '04', '05', '06', '07', '09', '11', '12', '13', '15', '16', '18', '19', '23', '24', '26', '2A', '2B', '30', '31', '32', '33', '34',
  '36', '37', '38', '39', '40', '41', '42', '43', '46', '47', '48', '63', '64', '65', '66', '69', '71', '73', '74', '81', '82', '83', '84', '86', '87',
]

interface Episode {
  /** Local dates, the first included, the last excluded. */
  from: string
  to: string
  departments: readonly string[]
  /** Zone whose recorded time these places followed. */
  zone: string
  explain: (there: string, paris: string) => string
}

const EPISODES: readonly Episode[] = [
  {
    from: '1900-01-01', to: '1919-01-01', departments: ANNEXED, zone: 'Europe/Berlin',
    explain: (there, paris) => `L’Alsace et la Moselle, allemandes jusqu’en novembre 1918, suivaient l’heure de Berlin : ${there}, et non ${paris} comme à Paris.`,
  },
  {
    // The IANA database keeps the French rules of 1940 to 1944 for Monaco and "many French locations", not for Paris.
    from: '1940-06-14', to: '1942-11-01', departments: UNOCCUPIED, zone: 'Europe/Monaco',
    explain: (there, paris) => `En zone non occupée, l’heure légale était ${there}, et non ${paris} comme à Paris. La ligne de démarcation coupait certains départements : vérifiez de quel côté se trouvait la commune.`,
  },
]

/**
 * Points out a birth in France whose legal time was not that of Paris. It is a notice and not a correction: the
 * database does not say which town followed which clock. Without a department (typed coordinates), it is given too.
 */
export function legalTimeNotice(birth: Pick<BirthInput, 'date' | 'time' | 'placeLabel' | 'zone'>): LegalTimeNotice | null {
  if (birth.zone.kind !== 'iana' || birth.zone.zone !== 'Europe/Paris') return null
  const local = parseLocalDateTime(birth.date, birth.time)
  if (!local) return null
  // Charts saved without a department for a French town are births in Paris.
  const town = /(?:\((\d[\dAB])\))?, France$/.exec(birth.placeLabel)
  const department = town ? (town[1] ?? '75') : null
  const episode = EPISODES.find((e) => birth.date >= e.from && birth.date < e.to && (!department || e.departments.includes(department)))
  if (!episode) return null
  const there = zonedToUtc(local, episode.zone).offsetMinutes
  const paris = zonedToUtc(local, 'Europe/Paris').offsetMinutes
  return there === paris ? null : { text: episode.explain(formatOffset(there), formatOffset(paris)), minutes: there }
}
