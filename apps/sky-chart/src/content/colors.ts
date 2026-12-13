// French name of a colour, so that explanations quote the colour the scene really draws instead of a hand-written one.

/** Hue, saturation and lightness of a `#rrggbb` colour: hue in degrees, the others from 0 to 1. */
export function toHsl(hex: string): { h: number; s: number; l: number } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s, l }
}

/** Base colour name in French: "blanc", "gris", "rouge", "orange", "jaune", "vert", "turquoise", "bleu", "violet" or "rose". */
export function colorName(hex: string): string {
  const { h, s, l } = toHsl(hex)
  if (l > 0.9) return 'blanc'
  if (s < 0.25) return 'gris'
  if (h < 15 || h >= 345) return 'rouge'
  if (h < 38) return 'orange'
  if (h < 70) return 'jaune'
  if (h < 165) return 'vert'
  if (h < 195) return 'turquoise'
  if (h < 255) return 'bleu'
  if (h < 295) return 'violet'
  return 'rose'
}
