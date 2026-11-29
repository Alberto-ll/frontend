import type { Coupon } from '../types/couponType';

// Reglas de presentación compartidas entre la lista y el detalle de cupones.
// Mantener aquí la lógica de estado/vencimiento evita divergencias visuales.

export const EXPIRING_SOON_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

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
  date: Date | null;
  expired: boolean;
  daysLeft: number | null;
};

export type StatusInfo = {
  label: string;
  background: string;
  color: string;
};

export function parseExpiringDate(value?: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getExpiryInfo(value: string | undefined, now: Date): ExpiryInfo {
  const date = parseExpiringDate(value);
  if (!date) return { date: null, expired: false, daysLeft: null };

  // El cupón es válido hasta el final del día de vencimiento (mismo criterio
  // que el backend). Se comparan días calendario para evitar desfases por DST.
  const daysLeft = Math.round(
    (startOfDay(date).getTime() - startOfDay(now).getTime()) / MS_PER_DAY
  );

  return { date, expired: daysLeft < 0, daysLeft };
}

export function isWelcomeCoupon(coupon: Coupon): boolean {
  return Boolean(coupon.isWelcome || coupon.isTemplate);
}

export function getWelcomeState(
  coupon: Coupon,
  activeWelcomeId: number | null,
  now: Date
): WelcomeState {
  const { expired, daysLeft } = getExpiryInfo(coupon.expiringDate, now);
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

export function getStatusInfo(coupon: Coupon, now: Date): StatusInfo {
  const rawStatus = (coupon.status ?? '').trim();
  const normalizedStatus = rawStatus.toLowerCase();
  const { expired, daysLeft } = getExpiryInfo(coupon.expiringDate, now);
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
