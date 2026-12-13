// Builds the complete, self-describing data set of a chart for later analysis (by hand or by an AI assistant).
import { balance, dignityOf, hemispheres, houseRulers, moonPhase, stelliums } from '../astro/analysis'
import { norm360, zodiacPosition } from '../astro/angles'
import { transitAspects, type Chart, type ChartSettings } from '../astro/chart'
import { houseOf } from '../astro/houses'
import type { SkyEvent } from '../astro/timeline'
import { formatOffset } from '../astro/time'
import {
  ASPECTS, BODIES, BODY_IDS, ELEMENTS, HOUSE_SYSTEM_LABELS, MODALITIES, PLANET_IDS, SIGNS, type PlanetId,
} from '../astro/zodiac'
import { DIGNITY_LABELS, MOON_PHASES, PATTERN_MEANINGS } from '../content/meanings'
import { formatLocal } from '../format'
import type { ZoneMode } from '../astro/time'
import type { BirthInput, ResolvedBirth } from '../state/birth'

export const EXPORT_FORMAT = 'sky-chart-export'
export const EXPORT_VERSION = 1

/** Conventions needed to read the numbers correctly; shipped inside every export. */
export const READING_NOTES: readonly string[] = [
  'Zodiaque tropical ; positions géocentriques apparentes sur l’écliptique vraie de la date. Les longitudes vont de 0° (début du Bélier) à 360°.',
  'Les astres sont calculés avec Astronomy Engine (VSOP87, théorie lunaire de Brown, Pluton par intégration numérique), vérifiés contre la Swiss Ephemeris à quelques centièmes de degré près.',
  'Un astre est rétrograde quand sa vitesse en longitude est négative. Les points calculés (nœud, Lilith, Part de Fortune) ne sont jamais déclarés rétrogrades.',
  'Les maisons sont celles du système indiqué ; Placidus et Koch sont remplacés par Porphyre au-delà des cercles polaires (champ housesUsed).',
  'L’orbe d’un aspect est l’écart à l’angle exact, en degrés ; « appliquant » signifie que l’astre le plus rapide se rapproche de l’angle exact, « séparant » qu’il s’en éloigne.',
  'Orbes par défaut : conjonction et opposition 8°, trigone et carré 7°, sextile 5° ; +2° avec le Soleil ou la Lune pour les aspects majeurs (+1° pour le sextile) ; ×0,6 avec les points calculés et les angles ; multipliés par le facteur d’orbes du réglage.',
  'La Part de Fortune vaut Ascendant + Lune - Soleil de jour, Ascendant + Soleil - Lune de nuit.',
  'Les maîtrises « modernes » attribuent Pluton au Scorpion, Uranus au Verseau, Neptune aux Poissons ; les maîtrises traditionnelles gardent Mars, Saturne et Jupiter.',
  'Les équilibres (éléments, modes) comptent les dix planètes plus l’Ascendant et le Milieu du Ciel, une fois chacun.',
  'Si l’heure de naissance est inconnue, midi est utilisé : l’Ascendant, les maisons et la Lune ne sont pas fiables.',
  'L’astrologie est une tradition symbolique sans validation scientifique ; les significations ne figurent pas dans ce fichier.',
]

export const AI_PROMPT = [
  'Tu es un astrologue pédagogue. À partir uniquement des données ci-dessous (ne recalcule ni n’invente aucune position), propose une lecture structurée de ce thème :',
  '1) le trio Soleil, Lune, Ascendant et le maître d’Ascendant ;',
  '2) les équilibres (éléments, modes, hémisphères) et la phase lunaire ;',
  '3) chaque planète par signe, maison, dignité et aspects serrés ;',
  '4) les figures (grand trigone, carré en T, etc.) et les concentrations ;',
  '5) les points d’attention, dont la fiabilité de l’heure de naissance.',
  'Distingue ce que dit la tradition de ce qui relève de l’hypothèse, et rappelle que l’astrologie est une tradition symbolique.',
].join('\n')

export interface ExportPosition {
  /** Ecliptic longitude, degrees, 0 to 360. */
  longitude: number
  sign: string
  signName: string
  degree: number
  minute: number
  /** `10°30' Capricorne`. */
  text: string
}

export interface ExportPoint {
  id: string
  name: string
  kind: 'planet' | 'point' | 'angle'
  position: ExportPosition
  house: number | null
  retrograde: boolean | null
  /** Degrees per day; negative when retrograde. */
  speed: number | null
  latitude: number | null
  declination: number | null
  rightAscension: number | null
  /** Geocentric distance in astronomical units. */
  distanceAu: number | null
  /** Geometric altitude above the local horizon, degrees. */
  altitude: number | null
  dignity: string | null
}

export interface ExportAspect {
  a: string
  b: string
  aspect: string
  aspectName: string
  angle: number
  orb: number
  maxOrb: number
  applying: 'applying' | 'separating' | null
  nature: 'harmonious' | 'tense' | 'neutral'
}

export interface ExportMoment {
  utc: string
  local: string
  /** Planets and points at that instant, with the houses of the birth chart. */
  points: ExportPoint[]
  /** Aspects of these planets to the natal points (orbs reduced to 30 %). */
  aspectsToNatal: ExportAspect[]
}

export interface ExportEvent {
  utc: string
  local: string
  kind: SkyEvent['kind']
  description: string
}

export interface ChartExport {
  format: typeof EXPORT_FORMAT
  version: typeof EXPORT_VERSION
  generatedAt: string
  prompt?: string
  birth: {
    name: string
    localDate: string
    localTime: string
    timeKnown: boolean
    utc: string
    utcOffset: string
    timeZone: string
    place: { label: string; latitude: number; longitude: number }
    warnings: string[]
  }
  settings: {
    houseSystem: string
    housesUsed: string
    nodeType: string
    orbFactor: number
    aspects: string[]
    bodies: string[]
  }
  sky: { localSiderealTime: number; obliquity: number; sect: 'diurnal' | 'nocturnal' }
  angles: ExportPoint[]
  houses: {
    house: number
    cusp: ExportPosition
    ruler: string
    traditionalRuler: string
    rulerSign: string
    rulerHouse: number
  }[]
  points: ExportPoint[]
  aspects: ExportAspect[]
  patterns: { type: string; name: string; points: string[] }[]
  stelliums: { by: 'sign' | 'house'; where: string; members: string[] }[]
  balance: {
    elements: Record<string, { count: number; members: string[] }>
    modalities: Record<string, { count: number; members: string[] }>
    dominantElements: string[]
    dominantModalities: string[]
    hemispheres: { above: string[]; below: string[]; east: string[]; west: string[] }
  }
  moonPhase: { name: string; elongation: number; illumination: number; waxing: boolean }
  ascendantRuler: { sign: string; ruler: string; traditionalRuler: string; rulerSign: string; rulerHouse: number }
  moment?: ExportMoment
  events?: ExportEvent[]
  notes: string[]
}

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
  withPrompt: boolean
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
    text: `${z.degree}°${String(z.minute).padStart(2, '0')}' ${SIGNS[z.sign].name}`,
  }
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
      name: BODIES[id].name,
      kind: planet ? 'planet' : 'point',
      position: exportPosition(p.lon),
      house: p.house,
      retrograde: Number.isFinite(p.speed) && id !== 'node' && id !== 'lilith' ? p.retrograde : null,
      speed: finite(p.speed, 4),
      latitude: finite(p.lat, 4),
      declination: finite(p.dec, 4),
      rightAscension: finite(p.ra, 4),
      distanceAu: p.dist > 0 ? round(p.dist, 5) : null,
      altitude: finite(p.altitude, 2),
      dignity: dignity ? DIGNITY_LABELS[dignity].name : null,
    }
  })
}

function anglesOf(chart: Chart): ExportPoint[] {
  const { asc, mc, cusps } = chart.houses
  return ([['asc', 'Ascendant', asc], ['dsc', 'Descendant', asc + 180], ['mc', 'Milieu du Ciel', mc], ['ic', 'Fond du Ciel', mc + 180]] as const).map(
    ([id, name, lon]): ExportPoint => ({
      id, name, kind: 'angle', position: exportPosition(lon), house: houseOf(lon, cusps),
      retrograde: null, speed: null, latitude: null, declination: null, rightAscension: null, distanceAu: null, altitude: null, dignity: null,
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

export function buildExport(input: ExportInput): ChartExport {
  const { birth, resolved, natal, settings, moment, events, generatedAt } = input
  const { elements, modalities } = balance(natal)
  const hemi = hemispheres(natal)
  const phase = moonPhase(natal)
  const rulers = houseRulers(natal)
  const ascSign = zodiacPosition(natal.houses.asc).sign
  const ascRuler = SIGNS[ascSign].ruler
  const dominant = <K extends string>(rows: { key: K; members: string[] }[]) => {
    const max = Math.max(...rows.map((r) => r.members.length))
    return rows.filter((r) => r.members.length === max).map((r) => r.key)
  }
  const warnings: string[] = []
  if (birth.timeUnknown) warnings.push('Heure de naissance inconnue : midi est utilisé ; Ascendant, maisons et Lune ne sont pas fiables.')
  if (resolved.ambiguous) warnings.push('L’heure locale a existé deux fois (changement d’heure) : la première occurrence est retenue.')
  if (resolved.skipped) warnings.push('L’heure locale n’a pas existé (changement d’heure) : l’instant retenu suit le saut d’horloge.')
  if (natal.houses.system !== natal.houses.requested) {
    warnings.push(`${HOUSE_SYSTEM_LABELS[natal.houses.requested]} n’est pas défini à cette latitude : maisons de Porphyre utilisées.`)
  }

  const data: ChartExport = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    generatedAt: generatedAt.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    ...(input.withPrompt ? { prompt: AI_PROMPT } : {}),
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
    patterns: natal.patterns.map((p) => ({ type: p.type, name: PATTERN_MEANINGS[p.type].name, points: p.points })),
    stelliums: stelliums(natal).map((s) => ({
      by: s.by, where: s.by === 'sign' ? SIGNS[s.index].name : `maison ${s.index}`, members: s.members,
    })),
    balance: {
      elements: Object.fromEntries(elements.map((e) => [e.key, { count: e.members.length, members: e.members }])),
      modalities: Object.fromEntries(modalities.map((m) => [m.key, { count: m.members.length, members: m.members }])),
      dominantElements: dominant(elements),
      dominantModalities: dominant(modalities),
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
    notes: [...READING_NOTES],
  }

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
      utc: iso(e.utcMs), local: formatLocal(e.utcMs, offsetAt(e.utcMs)), kind: e.kind, description: describeEvent(e),
    }))
  }
  return data
}

export const ELEMENT_NAMES: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(ELEMENTS).map(([k, v]) => [k, v.name]))
export const MODALITY_NAMES: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(MODALITIES).map(([k, v]) => [k, v.name]))
