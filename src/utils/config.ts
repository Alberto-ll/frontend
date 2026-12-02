/**
 * Configuración central de presentación de fechas.
 *
 * Centraliza los fallbacks de las variables de entorno para evitar ciclos de
 * importación entre `date.ts` y `format.ts` (ambos importan de aquí).
 */
export const TZ = import.meta.env.VITE_TZ ?? 'America/Argentina/Buenos_Aires';
export const LOCALE = import.meta.env.VITE_LOCALE ?? 'es-AR';
