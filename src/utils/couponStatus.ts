import type { Coupon } from '../types/couponType';
import { getTodayDateOnly, daysDiffDateOnly, extractDateOnly } from './date';

// Reglas de presentación compartidas entre la lista y el detalle de cupones.
// Mantener aquí la lógica de estado/vencimiento evita divergencias visuales.

export const EXPIRING_SOON_DAYS = 7;

export type WelcomeState = 'activo' | 'por-expirar' | 'expirado';

export type WelcomeStateMeta = {
  label: string;
  color: string;
};

export const WELCOME_STATE_META: Record<WelcomeState, WelcomeStateMeta> = {
  activo: { label: 'activo', color: '#7bed9f' },
  'por-expirar': { label: 'por expirar', color: '#ffe066' },
  expirado: { label: 'expirado', color: '#ff9a9e' },
};

export type ExpiryInfo = {
  status: 'valid' | 'expiring_soon' | 'expired';
  daysLeft: number | null;
  expiringDay: string | null;
  expired: boolean;
};

export type StatusInfo = {
  label: string;
  background: string;
  color: string;
};

/**
 * Normaliza el vencimiento a date-only (YYYY-MM-DD).
 * El backend puede enviar 'YYYY-MM-DD' o un ISO completo; ambos casos se
 * reducen a la parte de fecha sin instanciar Date, evitando el corrimiento
 * de día en zonas con offset negativo.
 */
export function parseExpiringDate(value?: string | null): string | null {
  if (value == null) return null;
  return extractDateOnly(value);
}

export function getExpiryInfo(
  expiringDate: string | undefined,
  today: string = getTodayDateOnly()
): ExpiryInfo {
  if (!expiringDate) {
    return {
      status: 'expired',
      daysLeft: null,
      expiringDay: null,
      expired: true,
    };
  }

  const expiringDay = extractDateOnly(expiringDate);
  const daysLeft = daysDiffDateOnly(today, expiringDay);

  if (daysLeft < 0) {
    return {
      status: 'expired',
      daysLeft,
      expiringDay,
      expired: true,
    };
  }

  if (daysLeft <= 3) {
    return {
      status: 'expiring_soon',
      daysLeft,
      expiringDay,
      expired: false,
    };
  }

  return {
    status: 'valid',
    daysLeft,
    expiringDay,
    expired: false,
  };
}

export function isWelcomeCoupon(coupon: Coupon): boolean {
  return Boolean(coupon.isWelcome || coupon.isTemplate);
}

export function getWelcomeState(
  coupon: Coupon,
  activeWelcomeId?: number | null
): WelcomeState {
  const today = getTodayDateOnly();
  const { expired, daysLeft } = getExpiryInfo(coupon.expiringDate, today);
  const normalizedStatus = (coupon.status ?? '').trim().toLowerCase();
  const statusExpired = normalizedStatus === 'expirado' || normalizedStatus === 'expired';
  const statusActive = normalizedStatus === 'activo' || normalizedStatus === 'active';

  if (expired || statusExpired) return 'expirado';

  // El endpoint /active-welcome identifica cuál es el cupón de bienvenida
  // vigente. Si no coincide y el estado no es activo, se considera no vigente.
  const isActiveWelcome = activeWelcomeId !== null && coupon.id === activeWelcomeId;
  if (!isActiveWelcome && !statusActive) return 'expirado';

  if (daysLeft !== null && daysLeft <= EXPIRING_SOON_DAYS) return 'por-expirar';
  return 'activo';
}

export function getStatusInfo(coupon: Coupon): StatusInfo {
  const today = getTodayDateOnly();
  const rawStatus = (coupon.status ?? '').trim();
  const normalizedStatus = rawStatus.toLowerCase();
  const { expired, daysLeft } = getExpiryInfo(coupon.expiringDate, today);
  const statusExpired = normalizedStatus === 'expirado' || normalizedStatus === 'expired';
  const statusActive = normalizedStatus === 'activo' || normalizedStatus === 'active';

  if (expired || statusExpired) {
    return { label: 'expirado', background: '#fdeeed', color: '#e74c3c' };
  }

  if (!statusActive) {
    return { label: rawStatus || 'N/A', background: '#eef0f2', color: '#6c757d' };
  }

  if (daysLeft !== null && daysLeft <= EXPIRING_SOON_DAYS) {
    return { label: 'por expirar', background: '#fff8e1', color: '#b7791f' };
  }

  return { label: 'activo', background: '#e8f8f0', color: '#27ae60' };
}

export function getExpiryHint(
  expired: boolean,
  daysLeft: number | null,
  hasDate: boolean
): { text: string; tone: 'expired' | 'soon' } | null {
  if (!hasDate || daysLeft === null) return null;

  if (expired) {
    const days = Math.abs(daysLeft);
    return { text: `Venció hace ${days} ${days === 1 ? 'día' : 'días'}`, tone: 'expired' };
  }

  if (daysLeft === 0) return { text: 'Vence hoy', tone: 'soon' };
  if (daysLeft === 1) return { text: 'Vence mañana', tone: 'soon' };
  if (daysLeft <= EXPIRING_SOON_DAYS) {
    return { text: `Vence en ${daysLeft} días`, tone: 'soon' };
  }

  return null;
}
