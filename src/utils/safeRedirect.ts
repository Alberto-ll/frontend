const DEFAULT_REDIRECT = '/reserve-pitch';

/**
 * Valida y normaliza un destino de redirección proveniente de la query string
 * (`?redirect=...`). Sólo se permiten paths relativos internos.
 *
 * Bloquea:
 *  - protocolos peligrosos (javascript:, data:, vbscript:)
 *  - URLs absolutas (http://, https://)
 *  - protocol-relative URLs (//evil.com) y su variante con backslash (/\evil.com)
 *  - caracteres de control (tab, newline, etc.) que pueden causar bypass
 *  - cualquier valor que no comience con "/"
 */
export function safeRedirect(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_REDIRECT;

  // Rechazar caracteres de control (tab, newline, etc.)
  if (/[\u0000-\u001F\u007F]/.test(raw)) return DEFAULT_REDIRECT;

  // Rechazar protocolos peligrosos
  if (/^(javascript|data|vbscript):/i.test(raw)) return DEFAULT_REDIRECT;

  // Rechazar URLs absolutas
  if (/^https?:\/\//i.test(raw)) return DEFAULT_REDIRECT;

  // Rechazar // y /\
  if (raw.startsWith('//') || raw.startsWith('/\\')) return DEFAULT_REDIRECT;

  // Permitir solo paths relativos
  if (!raw.startsWith('/')) return DEFAULT_REDIRECT;

  return raw;
}
