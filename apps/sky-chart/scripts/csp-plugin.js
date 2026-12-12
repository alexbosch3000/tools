// Vite plugin writing the Content Security Policy into the built page, for hosts that send no headers (GitHub Pages).

/**
 * Policy of nginx/security-headers.conf without frame-ancestors, which a <meta> tag cannot carry.
 * Applied to builds only: the development server injects inline scripts for hot reload.
 */
export const CSP = "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'"

/** Inserts the policy first in <head>, before any script or stylesheet. */
export function injectCsp(html) {
  if (!html.includes('<head>')) throw new Error('index.html has no <head> to carry the Content Security Policy')
  return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`)
}

export function cspPlugin() {
  return { name: 'sky-chart-csp', apply: 'build', transformIndexHtml: (html) => injectCsp(html) }
}
