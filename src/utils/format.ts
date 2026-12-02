import { TZ, LOCALE } from './config';
import { extractDateOnly } from './date';

// Re-exports para conveniencia
export { getTodayDateOnly, getWeekdayIndexInTZ } from './date';

const DEFAULT_DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
};

/**
 * Formatea una fecha date-only (YYYY-MM-DD) sin timeZone.
 * Nunca instancia Date desde ISO completo.
 */
export function formatDateOnly(
  value: string | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (value == null) return '';

  const dateOnly = extractDateOnly(value);
  const [year, month, day] = dateOnly.split('-').map(Number);

  // Medianoche LOCAL, no UTC
  const date = new Date(year, month - 1, day);

  const opts = options ?? DEFAULT_DATE_OPTIONS;
  return date.toLocaleDateString(LOCALE, opts);
}

/**
 * Formatea un instante con timeZone.
 */
export function formatDateTimeInTZ(
  value: string | number | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (value == null) return '';

  const date = new Date(value);
  return date.toLocaleString(LOCALE, { timeZone: TZ, ...options });
}

/**
 * Formatea solo la fecha de un instante con timeZone.
 */
export function formatDateInTZ(
  value: string | number | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (value == null) return '';

  const date = new Date(value);
  return date.toLocaleDateString(LOCALE, { timeZone: TZ, ...options });
}

/**
 * Formatea solo la hora de un instante con timeZone.
 */
export function formatTimeInTZ(
  value: string | number | Date | null | undefined
): string {
  if (value == null) return '';

  const date = new Date(value);
  return date.toLocaleTimeString(LOCALE, { timeZone: TZ });
}
