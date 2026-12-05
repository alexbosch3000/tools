// Display of dates and durations in French, in the time zone of the browser.

const DATE_TIME = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
})
const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** "aujourd'hui 10:00", "hier 18:30", or "mar. 3 nov., 10:00" for older dates. */
export function formatCapturedAt(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  if (days === 0) return `aujourd’hui ${TIME.format(date)}`
  if (days === 1) return `hier ${TIME.format(date)}`
  return DATE_TIME.format(date)
}

/** "0:07", "4:59": minutes and seconds of a recording. */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}
