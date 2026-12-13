// File names of exports: readable, lower case, without accents or characters a file system dislikes.

/** `theme-marie-curie-1867-11-07.md` from a name, a local birth date and an extension. */
export function exportFileName(name: string, localDate: string, extension: 'md' | 'json'): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
  return ['theme', slug, /^\d{4}-\d{2}-\d{2}$/.test(localDate) ? localDate : ''].filter(Boolean).join('-') + `.${extension}`
}
