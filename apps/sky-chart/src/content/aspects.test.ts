// Tests of the texts of the aspects: the relation announced between two signs is the one of their elements and modes.
import { describe, expect, it } from 'vitest'
import { SIGNS } from '../astro/zodiac'
import { LINES_LEGEND, outOfSignText, pickedText, signLinkText, signNature, untickedText } from './aspects'

const PAIRS = SIGNS.flatMap((_, a) => SIGNS.map((__, b) => [a, b] as const))
const POLARITY = { fire: 'active', air: 'active', earth: 'receptive', water: 'receptive' }

describe('signLinkText', () => {
  it('says "même élément" or "même mode" for the signs that share it, and only for them', () => {
    for (const [a, b] of PAIRS.filter(([x, y]) => x !== y)) {
      const text = signLinkText(a, b)
      expect(text.includes('même élément'), text).toBe(SIGNS[a].element === SIGNS[b].element)
      expect(text.includes('même mode'), text).toBe(SIGNS[a].modality === SIGNS[b].modality)
      expect(text, text).toBe(signLinkText(b, a).replace(/\((\S+) et (\S+)\)/, '($2 et $1)'))
      if (text.includes('compatibles')) expect(POLARITY[SIGNS[a].element]).toBe(POLARITY[SIGNS[b].element])
    }
  })

  it('names what the signs share', () => {
    expect(signLinkText(9, 1)).toBe('deux signes de même élément (Terre)')
    expect(signLinkText(7, 10)).toBe('deux signes de même mode (fixe)')
    expect(signLinkText(1, 7)).toBe('deux signes opposés, de même mode (fixe)')
    expect(signLinkText(10, 0)).toBe('deux signes d’éléments compatibles (Air et Feu)')
    expect(signLinkText(3, 3)).toBe('le même signe')
    expect(signNature(9)).toBe('Terre, cardinal')
  })
})

describe('texts of the view', () => {
  it('counts the aspects of the points picked', () => {
    expect(pickedText([], 19)).toBe('Tous les astres : 19 aspects.')
    expect(pickedText(['sun'], 1)).toBe('Soleil : 1 aspect.')
    expect(pickedText(['sun'], 0)).toBe('Soleil : aucun aspect.')
    expect(pickedText(['moon', 'saturn', 'uranus'], 3)).toBe('Lune, Saturne et Uranus : 3 aspects les relient.')
    expect(pickedText(['moon', 'uranus'], 1)).toBe('Lune et Uranus : 1 aspect les relie.')
    expect(pickedText(['sun', 'asc'], 0)).toBe('Soleil et Ascendant : aucun aspect ne les relie.')
  })

  it('says which signs an aspect out of sign should link', () => {
    expect(outOfSignText('square')).toBe('Hors signe : pour cet aspect, on attend deux signes de même mode. Il pèse un peu moins.')
    expect(outOfSignText('conjunction')).toContain('on attend le même signe')
  })

  it('names the aspects that the settings hide, and the colours of the lines', () => {
    expect(untickedText(['quincunx'])).toContain('quinconce')
    expect(LINES_LEGEND).toMatch(/Trait bleu : aspect harmonique\. Trait rouge : aspect tendu\. Arc jaune : conjonction\./)
  })
})
