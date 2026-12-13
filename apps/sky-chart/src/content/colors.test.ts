// Tests of the colour naming used by the 3D legend and the step explanations.
import { describe, expect, it } from 'vitest'
import { colorName, toHsl } from './colors'

describe('toHsl', () => {
  it('converts primary colours', () => {
    expect(toHsl('#ff0000')).toEqual({ h: 0, s: 1, l: 0.5 })
    expect(toHsl('#00ff00').h).toBe(120)
    expect(toHsl('#0000ff').h).toBe(240)
  })

  it('has no hue nor saturation for greys', () => {
    expect(toHsl('#808080')).toMatchObject({ h: 0, s: 0 })
  })
})

describe('colorName', () => {
  it('names the colours of the zodiac elements', () => {
    expect(colorName('#e5484d')).toBe('rouge')
    expect(colorName('#3fa98a')).toBe('vert')
    expect(colorName('#c1951a')).toBe('jaune')
    expect(colorName('#4a8fe8')).toBe('bleu')
  })

  it('names the colours of the circles of the sphere', () => {
    expect(colorName('#91a2b8')).toBe('gris')
    expect(colorName('#f1f4fb')).toBe('blanc')
    expect(colorName('#4199e5')).toBe('bleu')
    expect(colorName('#b18af0')).toBe('violet')
  })

  it('names the colours of the aspects', () => {
    expect(colorName('#5fa8ef')).toBe('bleu')
    expect(colorName('#ef6b6b')).toBe('rouge')
    expect(colorName('#e4b54e')).toBe('jaune')
  })

  it('names the remaining families', () => {
    expect(colorName('#ff9f43')).toBe('orange')
    expect(colorName('#00c8c8')).toBe('turquoise')
    expect(colorName('#f29bbd')).toBe('rose')
  })
})
