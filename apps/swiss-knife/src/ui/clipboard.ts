// Copies a text and confirms it on the button that was pressed.
import { element } from './dom.ts'

const FEEDBACK_MS = 1500

export function copyButton(label: string, value: string): HTMLButtonElement {
  const button = element('button', { type: 'button', textContent: 'Copier', ariaLabel: `Copier : ${label}` })
  button.addEventListener('click', () => void copyWithFeedback(button, value))
  return button
}

export async function copyWithFeedback(button: HTMLButtonElement, value: string): Promise<void> {
  const copied = await copyText(value)
  button.textContent = copied ? 'Copié' : 'Échec'
  setTimeout(() => (button.textContent = 'Copier'), FEEDBACK_MS)
}

async function copyText(value: string): Promise<boolean> {
  // Browsers offer navigator.clipboard over HTTPS and on localhost only: the older command covers plain HTTP.
  if (!window.isSecureContext) return copyWithCommand(value)
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

function copyWithCommand(value: string): boolean {
  const onCopy = (event: ClipboardEvent) => {
    event.preventDefault()
    event.clipboardData?.setData('text/plain', value)
  }
  document.addEventListener('copy', onCopy)
  try {
    return document.execCommand('copy')
  } finally {
    document.removeEventListener('copy', onCopy)
  }
}
