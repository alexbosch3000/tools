// Builds the complete, self-describing data set of a chart for later analysis (by hand or by an AI assistant).
import { balance, clearLeader, dignityOf, hemispheres, houseRulers, moonPhase, stelliums, type Weighted } from '../astro/analysis'
import { norm360, zodiacPosition } from '../astro/angles'
import { transitAspects, type Chart, type ChartSettings } from '../astro/chart'
import { CUSP_PROXIMITY, houseOf, nearestCusp } from '../astro/houses'
import type { SkyEvent } from '../astro/timeline'
import { formatOffset } from '../astro/time'
import {
  ASPECTS, BODIES, BODY_IDS, ELEMENTS, HOUSE_SYSTEM_LABELS, MODALITIES, PLANET_IDS, SIGNS, type PlanetId,
} from '../astro/zodiac'
import { DATA_LEVELS } from '../content/levels'
import { DIGNITY_LABELS, MOON_PHASES, PATTERN_MEANINGS } from '../content/meanings'
import { formatLocal, formatLocalEvent, pointName } from '../format'
import type { ZoneMode } from '../astro/time'
import type { DominanceConfig } from '../dominance/config'
import { readChart } from '../reading/reading'
import type { BirthInput, ResolvedBirth } from '../state/birth'
import { legalTimeNotice } from '../state/legalTime'
import { buildDominanceExport } from './dominanceExport'
import {
  EXPORT_FORMAT, EXPORT_VERSION, type ChartExport, type ExportAspect, type ExportLevel, type ExportLevels, type ExportPoint, type ExportPosition,
} from './exportTypes'
import { FIELD_LEVELS, keepLevels } from './fieldLevels'
import { buildReadingExport } from './readingExport'
import { aiPrompt, READING_NOTES } from './readingNotes'

export interface ExportInput {
  birth: BirthInput
  resolved: ResolvedBirth
  natal: Chart
  settings: ChartSettings
  /** Bodies shown in the application; the export always lists every planet and point, and records this choice. */
  bodies: readonly string[]
  /** Chart of another moment, read against the natal houses (the displayed transit). */
  moment?: { chart: Chart; offsetMinutes: number } | null
  events?: readonly SkyEvent[]
  /** Offset of the birth place at each event, to write local times. */
  offsetAt?: (utcMs: number) => number
  generatedAt: Date
  /** Fields above this level are left out. */
  maxLevel: ExportLevel
  withPrompt: boolean
  /** Dominance profile in use; the traits and the tensions exported do not depend on it. */
  profile: DominanceConfig
  /** Adds the detail of the dominants under that profile. */
  withDominance: boolean
}

const round = (value: number, digits: number) => Number(value.toFixed(digits))
const finite = (value: number, digits: number) => (Number.isFinite(value) ? round(value, digits) : null)

export function exportPosition(lon: number): ExportPosition {
  const z = zodiacPosition(lon)
  return {
    longitude: round(norm360(lon), 4),
    sign: SIGNS[z.sign].id,
    signName: SIGNS[z.sign].name,
    degree: z.degree,
    minute: z.minute,
    second: z.second,
    text: `${z.degree}°${String(z.minute).padStart(2, '0')}' ${SIGNS[z.sign].name}`,
    textSeconds: `${z.degree}°${String(z.minute).padStart(2, '0')}'${String(z.second).padStart(2, '0')}" ${SIGNS[z.sign].name}`,
  }
}

function nearCuspOf(lon: number, cusps: readonly number[]): ExportPoint['nearCusp'] {
  const near = nearestCusp(lon, cusps)
  return Math.abs(near.distance) < CUSP_PROXIMITY ? { house: near.house, distance: round(near.distance, 4) } : null
}

/** UTC instant to the second, `2000-01-01T11:00:00Z`: events come from a search and carry fractions of a second. */
const iso = (utcMs: number) => new Date(Math.round(utcMs / 1000) * 1000).toISOString().replace('.000Z', 'Z')

function pointsOf(chart: Chart): ExportPoint[] {
  return BODY_IDS.map((id) => {
    const p = chart.points[id]
    const planet = (PLANET_IDS as readonly string[]).includes(id)
    const dignity = planet ? dignityOf(id as PlanetId, p.sign) : null
    return {
      id,
      name: pointName(id, chart.settings),
      kind: planet ? 'planet' : BODIES[id].category === 'minor' ? 'minor' : 'point',
      position: exportPosition(p.lon),
      house: p.house,
      retrograde: Number.isFinite(p.speed) && id !== 'node' && id !== 'lilith' ? p.retrograde : null,
      speed: finite(p.speed, 4),
      latitude: finite(p.lat, 4),
      declination: finite(p.dec, 4),
      rightAscension: finite(p.ra, 4),
      distanceAu: p.dist > 0 ? round(p.dist, 5) : null,
      altitude: finite(p.altitude, 2),
      nearCusp: nearCuspOf(p.lon, chart.houses.cusps),
      dignity: dignity ? DIGNITY_LABELS[dignity].name : null,
    }
  })
}

function anglesOf(chart: Chart): ExportPoint[] {
  const { asc, mc, cusps } = chart.houses
  // Normalised like the cusps: a rounding error would put the angle in the house that ends there.
  return ([['asc', 'Ascendant', asc], ['dsc', 'Descendant', norm360(asc + 180)], ['mc', 'Milieu du Ciel', mc], ['ic', 'Fond du Ciel', norm360(mc + 180)]] as const).map(
    ([id, name, lon]): ExportPoint => ({
      id, name, kind: 'angle', position: exportPosition(lon), house: houseOf(lon, cusps),
      retrograde: null, speed: null, latitude: null, declination: null, rightAscension: null, distanceAu: null, altitude: null, dignity: null,
      nearCusp: null,
    }),
  )
}

function aspectsOf(aspects: Chart['aspects']): ExportAspect[] {
  return aspects.map((a) => {
    const info = ASPECTS.find((x) => x.id === a.type)!
    return {
      a: a.a, b: a.b, aspect: a.type, aspectName: info.name, angle: info.angle,
      orb: round(a.orb, 4), maxOrb: round(a.maxOrb, 3),
      applying: a.applying === true ? 'applying' : a.applying === false ? 'separating' : null,
      nature: info.nature,
    }
  })
}

/** French name of a body, point or angle id. */
export const bodyName = (id: string) => (id === 'asc' ? 'Ascendant' : id === 'mc' ? 'Milieu du Ciel' : BODIES[id as keyof typeof BODIES]?.name ?? id)

/** Time zone as the user chose it, in words. */
export function zoneDescription(zone: ZoneMode): string {
  if (zone.kind === 'iana') return zone.zone
  if (zone.kind === 'offset') return `décalage manuel ${formatOffset(zone.minutes)}`
  return 'heure moyenne locale'
}

function describeEvent(e: SkyEvent): string {
  const who = bodyName(e.body)
  switch (e.kind) {
    case 'ingress':
    case 'angle':
      return `${who} entre en ${SIGNS[e.value!].name}`
    case 'station':
      return `${who} ${e.retrograde ? 'devient rétrograde' : 'reprend son mouvement direct'}`
    case 'house':
      return `${who} entre en maison natale ${e.value}`
    case 'aspect':
      return `${who} en ${ASPECTS.find((a) => a.id === e.aspect)!.name.toLowerCase()} exacte à ${bodyName(e.target!)} natal`
  }
}

/** The scale up to a level, and the level of the fields of a data set. */
function levelsOf(data: object, max: ExportLevel): ExportLevels {
  return {
    max,
    scale: DATA_LEVELS.filter(({ level }) => level <= max).map(({ level, name, definition }) => ({ level, name, definition })),
    fields: Object.fromEntries(Object.entries(FIELD_LEVELS).filter(([path, level]) => level <= max && path.split('.')[0] in data)),
  }
}

/** Clear dominant of a balance, as a list that is empty when there is none. */
const leaders = (groups: readonly Weighted<string>[]) => [clearLeader(groups)].filter((key) => key !== null)

export function buildExport(input: ExportInput): ChartExport {
  const { birth, resolved, natal, settings, moment, events, generatedAt } = input
  const reading = readChart(natal, { timeUnknown: birth.timeUnknown, profile: input.profile })
  const { elements, modalities } = balance(natal)
  const hemi = hemispheres(natal)
  const phase = moonPhase(natal)
  const rulers = houseRulers(natal)
  const ascSign = zodiacPosition(natal.houses.asc).sign
  const ascRuler = SIGNS[ascSign].ruler
  const warnings: string[] = []
  if (birth.timeUnknown) warnings.push('Heure de naissance inconnue : midi est utilisé ; Ascendant, maisons et Lune ne sont pas fiables.')
  if (resolved.ambiguous) warnings.push('L’heure locale a existé deux fois (changement d’heure) : la première occurrence est retenue.')
  if (resolved.skipped) warnings.push('L’heure locale n’a pas existé (changement d’heure) : l’instant retenu suit le saut d’horloge.')
  const notice = legalTimeNotice(birth)
  if (notice) warnings.push(`${notice.text} Ce thème est calculé avec l’heure de Paris.`)
  if (natal.houses.system !== natal.houses.requested) {
    warnings.push(`${HOUSE_SYSTEM_LABELS[natal.houses.requested]} n’est pas défini à cette latitude : maisons de Porphyre utilisées.`)
  }

  const data: Omit<ChartExport, 'levels' | 'prompt'> = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    generatedAt: generatedAt.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    birth: {
      name: birth.name,
      localDate: birth.date,
      localTime: birth.time,
      timeKnown: !birth.timeUnknown,
      utc: iso(resolved.utcMs),
      utcOffset: formatOffset(resolved.offsetMinutes),
      timeZone: zoneDescription(birth.zone),
      place: { label: birth.placeLabel, latitude: round(birth.lat, 4), longitude: round(birth.lon, 4) },
      warnings,
    },
    settings: {
      houseSystem: settings.houseSystem,
      housesUsed: natal.houses.system,
      nodeType: settings.nodeType,
      lilithType: settings.lilithType,
      orbSet: settings.orbSet,
      orbFactor: settings.orbFactor,
      aspects: [...settings.aspects],
      bodies: [...input.bodies],
    },
    sky: {
      localSiderealTime: round(norm360(natal.houses.armc), 4),
      obliquity: round(natal.sky.obliquity, 4),
      sect: natal.isDay ? 'diurnal' : 'nocturnal',
    },
    angles: anglesOf(natal),
    houses: rulers.map((r) => ({
      house: r.house,
      cusp: exportPosition(natal.houses.cusps[r.house - 1]),
      ruler: r.ruler,
      traditionalRuler: SIGNS[r.cuspSign].traditionalRuler,
      rulerSign: SIGNS[r.rulerSign].id,
      rulerHouse: r.rulerHouse,
    })),
    points: pointsOf(natal),
    aspects: aspectsOf(natal.aspects),
    patterns: reading.facts.figures.map((f) => ({ type: f.type, name: PATTERN_MEANINGS[f.type].name, points: f.points, maxOrb: round(f.maxOrb, 4) })),
    stelliums: stelliums(natal).map((s) => ({
      by: s.by, where: s.by === 'sign' ? SIGNS[s.index].name : `maison ${s.index}`, members: s.members,
    })),
    balance: {
      elements: Object.fromEntries(elements.map((e) => [e.key, { count: e.members.length, members: e.members }])),
      modalities: Object.fromEntries(modalities.map((m) => [m.key, { count: m.members.length, members: m.members }])),
      dominantElements: leaders(elements),
      dominantModalities: leaders(modalities),
      hemispheres: hemi,
    },
    moonPhase: {
      name: MOON_PHASES[phase.phase].name,
      elongation: round(phase.elongation, 2),
      illumination: round(phase.illumination, 3),
      waxing: phase.waxing,
    },
    ascendantRuler: {
      sign: SIGNS[ascSign].id,
      ruler: ascRuler,
      traditionalRuler: SIGNS[ascSign].traditionalRuler,
      rulerSign: SIGNS[natal.points[ascRuler].sign].id,
      rulerHouse: natal.points[ascRuler].house,
    },
    reading: buildReadingExport(reading),
    notes: [...READING_NOTES],
  }

  if (input.withDominance) data.dominance = buildDominanceExport(natal, input.profile, birth.timeUnknown)
  if (moment) {
    data.moment = {
      utc: iso(moment.chart.utcMs),
      local: `${formatLocal(moment.chart.utcMs, moment.offsetMinutes)} (${formatOffset(moment.offsetMinutes)})`,
      points: pointsOf(moment.chart),
      aspectsToNatal: aspectsOf(transitAspects(moment.chart, natal, settings)),
    }
  }
  if (events) {
    const offsetAt = input.offsetAt ?? (() => resolved.offsetMinutes)
    data.events = events.map((e) => ({
      utc: iso(e.utcMs), local: formatLocalEvent(e.utcMs, offsetAt(e.utcMs), e.precision), precision: e.precision,
      kind: e.kind, description: describeEvent(e),
    }))
  }
  const { format, version, generatedAt: date, ...sections } = keepLevels(data, input.maxLevel)
  const prompt = input.withPrompt && aiPrompt({
    doctrine: input.maxLevel >= 3, words: input.maxLevel >= 4,
    dominance: 'dominance' in sections, moment: 'moment' in sections, events: 'events' in sections,
  })
  return { format, version, generatedAt: date, ...(prompt ? { prompt } : {}), levels: levelsOf(sections, input.maxLevel), ...sections }
}

export const ELEMENT_NAMES: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(ELEMENTS).map(([k, v]) => [k, v.name]))
export const MODALITY_NAMES: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(MODALITIES).map(([k, v]) => [k, v.name]))
