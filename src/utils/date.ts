/**
 * Parsea una fecha 'YYYY-MM-DD' como medianoche LOCAL.
 *
 * `new Date('YYYY-MM-DD')` (sin hora) la interpreta como UTC; al formatearla
 * con `toLocaleDateString` en un timezone con offset negativo retrocede al día
 * anterior. Forzar 'T00:00:00' hace que el parseo sea en horario local.
 */
export function parseLocalDate(dateString: string): Date {
  // Si llega un ISO completo (p. ej. '2026-11-20T03:00:00.000Z'), se usa solo
  // la parte de fecha para no generar un string de fecha inválido.
  const datePart = dateString.length > 10 ? dateString.slice(0, 10) : dateString;
  return new Date(`${datePart}T00:00:00`);
}

import { TZ } from './config';

/**
 * Extrae la parte date-only (YYYY-MM-DD) de un string ISO o date-only.
 * Si recibe "2026-11-30T00:00:00.000Z" → retorna "2026-11-30"
 * Si recibe "2026-11-30" → retorna "2026-11-30"
 * Helper reutilizable para evitar duplicar slice(0,10) en múltiples call sites.
 */
export function extractDateOnly(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * Construye un Date en medianoche local para un string date-only.
 * Útil para cálculos que necesitan un objeto Date.
 */
export function parseDateOnlyInTZ(str: string): Date {
  const [year, month, day] = str.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Retorna "hoy" como string YYYY-MM-DD en la zona horaria configurada (VITE_TZ).
 * Usa toLocaleDateString con timeZone para obtener la fecha correcta sin depender
 * de la zona del navegador.
 */
export function getTodayDateOnly(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: TZ });
}

/**
 * Compara dos strings date-only (YYYY-MM-DD).
 * Retorna true si son iguales.
 */
export function isSameDateOnly(a: string, b: string): boolean {
  return a === b;
}

/**
 * Calcula la diferencia en días entre dos fechas date-only.
 * Retorna (to - from) en días. Puede ser negativo.
 */
export function daysDiffDateOnly(from: string, to: string): number {
  const fromDate = parseDateOnlyInTZ(from);
  const toDate = parseDateOnlyInTZ(to);
  const diffMs = toDate.getTime() - fromDate.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Retorna el día de la semana (0-6, domingo-sábado) para un string date-only.
 * Usa componentes UTC para ser invariante a la zona horaria.
 */
export function getWeekdayIndexInTZ(dateOnly: string): number {
  const [year, month, day] = dateOnly.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCDay();
}
