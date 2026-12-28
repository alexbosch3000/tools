// Reading part of the chart export: personality traits, links between them and tensions, as data and in words.
import { ASPECTS } from '../astro/zodiac'
import {
  areasText, aspectText, counterweightText, linkEvidence, polesText, rolesText, structuralText, supportStrength, supportText, traitText,
} from '../content/reading'
import { formatNumber } from '../format'
import type { Figure, ReadingAspect } from '../reading/facts'
import type { Reading } from '../reading/reading'
import { factorAspects } from '../reading/traits'
import type { ExportFigure, ExportReading, ExportReadingAspect } from './exportTypes'

const orb = (value: number) => `${formatNumber(value, 2)}°`
const round = (value: number) => Number(value.toFixed(4))

const exportAspect = (a: ReadingAspect): ExportReadingAspect => ({
  a: a.a, b: a.b, aspect: a.type, aspectName: ASPECTS.find((x) => x.id === a.type)!.name, orb: round(a.orb), outOfSign: a.outOfSign, text: aspectText(a, orb),
})

const exportFigure = (f: Figure): ExportFigure => ({ type: f.type, points: f.points, maxOrb: round(f.maxOrb) })

export function buildReadingExport({ facts, traits, links, tensions }: Reading): ExportReading {
  const nameOf = (trait: (typeof traits)[number]) => traitText(trait.quality).name
  return {
    quincunxes: facts.aspects.filter((a) => a.type === 'quincunx').map(exportAspect),
    traits: traits.map((trait) => {
      const { name, resource, excess } = traitText(trait.quality)
      const { supports } = trait
      return { name, quality: trait.quality, areas: areasText(supports), resource, excess, strength: supportStrength(supports[0]), supports: supports.map((s) => supportText(s, orb)) }
    }),
    traitLinks: links.map((link) => ({
      kind: link.kind, traits: [nameOf(link.traits[0]), nameOf(link.traits[1])], aspects: link.aspects.map(exportAspect),
      figure: link.figure && exportFigure(link.figure), text: linkEvidence(link, orb),
    })),
    factorAspects: factorAspects(facts).map(exportAspect),
    tensions: tensions.ranked.map((t) => ({
      ...exportAspect(t.aspect), score: t.score, poles: polesText(t),
      roles: { [t.aspect.a]: t.roles[0], [t.aspect.b]: t.roles[1] }, rolesText: rolesText(t),
      figures: t.figures.map(exportFigure),
      mediators: t.mediators.map((m) => m.body), supports: t.supports.map(exportAspect), counterweights: counterweightText(t, orb),
    })),
    secondaryTensions: tensions.secondary.map(exportAspect),
    structuralTensions: tensions.structural.map((t) => ({ kind: t.kind, text: structuralText(t) })),
  }
}
