// Writes the results of the site comparison as Markdown, for a terminal or the summary of a GitHub Actions run.

/** Largest gap of a group in arc minutes, with the item it comes from. */
function largestGap(checks, group) {
  const measured = checks.filter((c) => c.group === group && c.gap !== null)
  const worst = measured.reduce((a, b) => (b.gap > a.gap ? b : a))
  return `${(worst.gap * 60).toFixed(2)}' ${worst.item.replace(/^orb of /, '')}`
}

export const errorsOf = ({ judged }) => judged.filter((c) => c.error)

function agreement(checks, group) {
  const some = checks.filter((c) => c.group === group)
  return some.length ? `${some.filter((c) => !c.error).length}/${some.length}` : '-'
}

const table = (head, rows) => [head, head.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n')

const list = (results, itemsOf) =>
  results.flatMap((r) => itemsOf(r).map((text) => `- ${r.site}, ${r.id}: ${text}`)).join('\n') || '- none'

export function reportOf(results) {
  const by = (entry) => results.filter((r) => r.entry === entry)
  const head = ['Site', 'Chart', 'Largest gap, bodies', 'Largest gap, angles', 'Largest gap, orbs', 'Houses', 'Aspects', 'Result']
  const row = (result) => {
    const checks = [...result.judged, ...result.measured]
    const errors = errorsOf(result).length
    return [
      result.site, result.id, ...['positions', 'angles', 'orbs'].map((group) => largestGap(checks, group)),
      agreement(checks, 'houses'), agreement(checks, 'aspects'), errors ? `${errors} in error` : 'agrees',
    ]
  }
  const changedByPlace = ({ measured }) => measured.filter((c) => c.error && c.gap === null).map((c) => c.error)
  return `## Coordinates and offset of the reference site typed: every value is judged

${table(head, by('coordinates').map(row))}

## City chosen in the list: the instant and the bodies are judged, the angles follow the coordinates of the city

${table(head, by('place').map(row))}

Houses and aspects that the coordinates of the city change:

${list(by('place'), changedByPlace)}

## Differences of convention, not counted as errors

${list(by('coordinates'), (r) => r.accepted)}

## Errors

${list(results, (r) => errorsOf(r).map((c) => `(${r.entry}) ${c.error}`))}
`
}
