// Tests of the texts of the guided reading: steps, themes and factors are those of the contract, and the sentences say what the data holds.
import { describe, expect, it } from 'vitest'
import { balance } from '../astro/analysis'
import { PLANET_IDS, SIGNS } from '../astro/zodiac'
import { READING_CONTRACT } from '../export/readingNotes'
import { bodyLabel, roman } from '../format'
import { read, SAMPLE, simulatedCharts } from '../reading/fixtures/charts'
import { THEMES } from '../reading/themes'
import type { Quality } from '../reading/traits'
import {
  areasText, aspectText, balanceText, counterweightText, factorText, LINK_LABELS, linkEvidence, nearAngleText, PERSONALITY_DISCLAIMER, PERSONALITY_TITLE,
  polesText, rolesText, STEPS, STEPS_TITLE, structuralText, supportStrength, supportText, TENSIONS_QUESTION, TENSIONS_TITLE, THEME_TEXTS, THEMES_TITLE,
  themeUnread, traitText,
} from './reading'

const plan = /```markdown\n([\s\S]*?)\n```/.exec(READING_CONTRACT)![1]
const [firstPart, secondPart] = plan.split('\n## Partie 2')
const headings = (text: string) => [...text.matchAll(/^### (.+)$/gm)].map((m) => m[1])
const QUALITIES: Quality[] = [...PLANET_IDS, ...SIGNS.map((_, i) => `sign${i}` as const)]

describe('titles of the reading', () => {
  it('follows the steps of the contract, with the same titles in the same order', () => {
    expect(STEPS.map((step, i) => `Étape ${i + 1} - ${step.title}`)).toEqual(headings(firstPart))
    expect(plan).toContain(`## Partie 1 - ${STEPS_TITLE}\n`)
  })

  it('follows the themes of the contract, with the same titles in the same order', () => {
    expect([...THEMES.map((t) => THEME_TEXTS[t.id].title), TENSIONS_TITLE]).toEqual(headings(secondPart))
    expect(plan).toContain(`## Partie 2 - ${THEMES_TITLE}\n`)
  })

  it('opens on the personality, with the sentence that the contract fixes', () => {
    expect(plan).toContain(`## ${PERSONALITY_TITLE}\n`)
    expect(READING_CONTRACT.toLowerCase()).toContain(`« hypothèse : ${PERSONALITY_DISCLAIMER.toLowerCase()} »`)
  })

  it('asks a question for each theme', () => {
    for (const question of [...Object.values(THEME_TEXTS).map((t) => t.question), TENSIONS_QUESTION]) expect(question).toMatch(/^[A-ZÀ-Ý].* \?$/)
  })
})

describe('factors of the themes', () => {
  const rows = new Map(READING_CONTRACT.split('#### Facteurs par thématique\n')[1].split('\n')
    .filter((line) => line.startsWith('| ')).map((line) => line.slice(2, -2).split(' | ') as [string, string]))

  it.each(THEMES.map((spec) => [THEME_TEXTS[spec.id].title, spec] as const))('reads for "%s" the factors of the contract', (title, spec) => {
    const factors = rows.get(title)!
    for (const id of spec.bodies) expect(factors).toContain(id === 'node' ? 'Nœuds' : bodyLabel(id))
    const planets = PLANET_IDS.filter((id) => spec.bodies.includes(id) || (id === 'moon' && spec.moonInRelation))
    expect(PLANET_IDS.filter((id) => factors.includes(bodyLabel(id)))).toEqual(planets)
    const houses = [...factors.matchAll(/(?<!\p{L})[IVX]+(?!\p{L})/gu)].map((m) => m[0])
    expect([...new Set(houses)].sort()).toEqual((spec.houses ?? []).map(roman).sort())
    expect(factors.includes('Ascendant')).toBe(spec.angles?.includes('asc') ?? false)
    expect(factors.includes('Milieu du Ciel')).toBe(spec.angles?.includes('mc') ?? false)
    expect(factors.includes('Fond du Ciel')).toBe(spec.angles?.includes('ic') ?? false)
    expect(factors.includes('maître du thème')).toBe(spec.chartRuler ?? false)
    expect(factors.includes('planètes en ')).toBe(spec.element !== undefined || spec.id === 'vocation')
  })
})

describe('words of the traits', () => {
  it('names each quality differently, with a resource and an excess', () => {
    const texts = QUALITIES.map(traitText)
    expect(new Set(texts.map((t) => t.name)).size).toBe(QUALITIES.length)
    for (const { name, resource, excess } of texts) {
      expect(name).toMatch(/^[A-ZÉ]\p{L}+$/u)
      expect(resource).not.toBe('')
      expect(excess).not.toBe('')
      expect(`${resource} ${excess}`).not.toMatch(/[–—.]/)
    }
  })
})

describe('sentences', () => {
  const { facts, traits, links, tensions, themes } = read(SAMPLE)
  const decimal = (orb: number) => orb.toFixed(1)

  it('gives an aspect with its orb, its strength and whether it is out of sign', () => {
    const find = (a: string, b: string) => facts.aspects.find((x) => x.a === a && x.b === b)!
    expect(aspectText(find('sun', 'saturn'))).toBe("Soleil trigone Saturne, 0°04' (très fort)")
    expect(aspectText(find('venus', 'mars'), decimal)).toBe('Vénus carré Mars, 3.6 (notable, hors signe)')
  })

  it('gives what a trait rests on and where it shows', () => {
    const [saturn, , , , , uranus] = traits
    expect(areasText(saturn.supports)).toBe('l’affirmation de soi et les émotions')
    expect(saturn.supports.map((s) => supportText(s, decimal))).toEqual(['Soleil trigone Saturne, 0.1', 'Lune opposition Saturne, 2.4'])
    expect(supportStrength(saturn.supports[0])).toBe('très fort')
    expect(supportText(uranus.supports[0], decimal)).toBe('Carré en T (Uranus, Lune, Saturne), orbe le plus large 4.4')
    const stellium = { kind: 'stellium' as const, stellium: facts.stelliums[0] }
    expect([areasText([stellium]), supportText(stellium), supportStrength(stellium)]).toEqual(['', 'Stellium en Verseau : Mars, Uranus et Neptune', '3 planètes'])
  })

  it('explains a link by its aspects and its figure', () => {
    expect(LINK_LABELS[links[0].kind]).toBe('contradiction')
    expect(linkEvidence(links[0], decimal)).toBe('Lune carré Uranus, 2.0 (fort), dans la figure Carré en T (Uranus, Lune, Saturne)')
  })

  it('gives the poles, the weight and the counterweights of a tension', () => {
    const [first, , , , last] = tensions.ranked
    expect(polesText(first)).toBe('Besoins émotionnels / limites')
    expect(rolesText(first)).toBe('Lune : luminaire ; Saturne : dominante dans la plupart des profils')
    expect(counterweightText(first, decimal)).toBe('Médiateur : Soleil (sextile Lune 2.5, trigone Saturne 0.1)')
    expect(rolesText(last)).toBe('')
    expect(counterweightText(last, decimal)).toBe(
      'Soutien côté Vénus : Neptune (sextile 1.7), Nœud Nord (point secondaire, trigone 2.4) ; soutien côté Mars : Milieu du Ciel (sextile 0.0), Jupiter (sextile 2.7)',
    )
    expect(counterweightText({ ...last, supports: [] })).toBe('Aucun')
  })

  it('says on which side of an angle a body stands', () => {
    const near = { body: 'sun', angle: 'asc', offset: -2.5 } as const
    expect(nearAngleText(near)).toBe("Soleil à 2°30' avant l’Ascendant")
    expect(nearAngleText({ ...near, angle: 'ic', offset: 2.5 })).toBe("Soleil à 2°30' après le Fond du Ciel")
  })

  it('describes the tensions of the distribution', () => {
    expect(tensions.structural.map(structuralText)).toEqual([
      'Vie extérieure / vie intime : 8 planètes au-dessus de l’horizon, 2 au-dessous.',
      'Initiative personnelle / relation aux autres : 7 planètes à l’est, 3 à l’ouest.',
    ])
    expect(structuralText({ kind: 'modes', angles: 'cardinal', luminaries: 'fixed' })).toContain('le Soleil et la Lune en mode Fixe')
    expect(structuralText({ kind: 'elements', ascendant: 'fire', sun: 'earth' })).toContain('l’Ascendant est en Feu, le Soleil en Terre')
    expect(structuralText({ kind: 'placement', house: 12, near: { body: 'sun', angle: 'asc', offset: -2.5 } })).toContain('en maison XII, une maison cadente')
  })

  it('names the clear dominants and the weak categories', () => {
    expect(balanceText(balance(SAMPLE))).toBe('Élément : aucune dominante nette, faible : Eau ; mode : dominante nette Fixe')
  })

  it('describes a house by its domain, its sign, its rulers and its occupants', () => {
    const house = themes.find((t) => t.id === 'innerLife')!.factors.find((f) => f.kind === 'house')!
    expect(factorText(house, '')).toEqual({
      label: 'Maison XII',
      text: 'l’intériorité, l’isolement, ce qui est caché. En Verseau ; maître Saturne en Taureau, maison I ; maître moderne Uranus en Verseau, maison XII, domicile ; présents : Mars et Uranus',
    })
  })

  it('writes every fact of simulated charts without a missing word', () => {
    for (const chart of simulatedCharts(60)) {
      for (const timeUnknown of [false, true]) {
        const r = read(chart, timeUnknown)
        const texts = [
          ...r.traits.flatMap((t) => [traitText(t.quality).name, areasText(t.supports), ...t.supports.flatMap((s) => [supportText(s), supportStrength(s)])]),
          ...r.links.map((l) => linkEvidence(l)),
          ...r.tensions.ranked.flatMap((t) => [polesText(t), aspectText(t.aspect), rolesText(t), counterweightText(t)]),
          ...r.tensions.structural.map(structuralText),
          ...r.themes.flatMap((t) => [themeUnread(t.unread), ...t.factors.flatMap((f) => Object.values(factorText(f, 'x')))]),
        ].join('\n')
        expect(texts).not.toMatch(/undefined|NaN|null|\[object|[–—]/)
      }
    }
  })
})
