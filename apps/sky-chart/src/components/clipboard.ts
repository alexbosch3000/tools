// Copies a text to the clipboard, on a page served over plain HTTP too, where browsers do not provide `navigator.clipboard`.

/** Tells whether the text was copied. */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard) return navigator.clipboard.writeText(text).then(() => true, () => false)
  return copySelection(text)
}

/** `execCommand` is deprecated, but it is the only way to copy outside HTTPS and localhost. It copies what is selected. */
function copySelection(text: string): boolean {
  const focused = document.activeElement
  const area = document.createElement('textarea')
  area.value = text
  area.readOnly = true
  area.style.position = 'fixed'
  area.style.opacity = '0'
  // Nothing outside an open modal dialog can be selected.
  const parent = document.querySelector('dialog[open]') ?? document.body
  parent.append(area)
  area.focus({ preventScroll: true })
  area.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true })
  }
}
