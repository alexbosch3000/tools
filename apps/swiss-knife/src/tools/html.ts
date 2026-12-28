// Escapes a text for HTML or XML, and decodes entities.
import type { Result, Tool } from '../tool.ts'

const SPECIAL: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

// Named entities of U+00A0 to U+00FF, in code point order.
const LATIN1 = (
  'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro ' +
  'para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil ' +
  'Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave ' +
  'Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml ' +
  'igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute ' +
  'thorn yuml'
).split(' ')

const NAMED = new Map<string, string>([
  ...LATIN1.map((name, index): [string, string] => [name, String.fromCharCode(0xa0 + index)]),
  ['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"],
  ['OElig', '\u0152'], ['oelig', '\u0153'], ['ndash', '\u2013'], ['mdash', '\u2014'],
  ['lsquo', '\u2018'], ['rsquo', '\u2019'], ['ldquo', '\u201c'], ['rdquo', '\u201d'],
  ['bull', '\u2022'], ['hellip', '\u2026'], ['euro', '\u20ac'], ['trade', '\u2122'], ['rarr', '\u2192'], ['larr', '\u2190'],
])

export const html: Tool = {
  id: 'html',
  category: 'Encodage',
  name: 'Entités HTML',
  summary: 'Échapper un texte pour HTML ou XML, ou décoder des entités.',
  keywords: 'xml escape unescape entity amp lt gt échapper',
  example: '<a href="/?a=1&b=2">Été</a>',
  options: [
    {
      id: 'mode',
      label: 'Opération',
      choices: [
        { value: 'special', label: 'Échapper & < > " \'' },
        { value: 'ascii', label: 'Échapper aussi les caractères non ASCII' },
        { value: 'decode', label: 'Décoder' },
      ],
    },
  ],
  run(input, { mode }) {
    if (mode === 'decode') return decode(input)
    const escaped = input.replace(/[&<>"']/g, (character) => SPECIAL[character])
    if (mode === 'special') return { output: escaped }
    return { output: escaped.replace(/[^\0-\x7f]/gu, (character) => `&#${character.codePointAt(0)};`) }
  },
}

/** Decodes the common entities only and names the others, instead of carrying the 2,000 names of the HTML standard. */
function decode(input: string): Result {
  const unknown = new Set<string>()
  const output = input.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z][a-z0-9]*));/gi, (entity, decimal, hex, name) => {
    const code = decimal ? Number(decimal) : parseInt(hex, 16)
    const character = name ? NAMED.get(name) : code <= 0x10ffff ? String.fromCodePoint(code) : undefined
    if (character === undefined) unknown.add(entity)
    return character ?? entity
  })
  return { output, notes: unknown.size > 0 ? [`Entités inconnues, laissées telles quelles : ${[...unknown].join(', ')}.`] : [] }
}
