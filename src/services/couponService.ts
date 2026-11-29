import { api } from './api';
import type { Coupon } from '../types/couponType';

export async function getAll(): Promise<Coupon[]> {
  return api.get<Coupon[]>('/api/coupons/getAll');
}

export async function getOne(id: number | string): Promise<Coupon> {
  return api.get<Coupon>(`/api/coupons/getOne/${id}`);
}

export async function add(data: Partial<Coupon>): Promise<Coupon> {
  return api.post<Coupon>('/api/coupons/add', data);
}

export async function update(id: number | string, data: Partial<Coupon>): Promise<Coupon> {
  return api.patch<Coupon>(`/api/coupons/update/${id}`, data);
}

export async function remove(id: number | string): Promise<void> {
  return api.del<void>(`/api/coupons/remove/${id}`);
}

export async function getActiveWelcomeCoupon(): Promise<Coupon | null> {
  try {
    return await api.get<Coupon>('/api/coupons/active-welcome');
  } catch {
    return null;
  }
}

/**
 * Igual que getActiveWelcomeCoupon(), pero solo interpreta el 404 como
 * "no hay cupón de bienvenida activo". Cualquier otro error (red, 401, 500)
 * se propaga para que la UI pueda distinguir "no existe" de "no se pudo
 * verificar" antes de crear un cupón.
 */
export async function getActiveWelcomeCouponStrict(): Promise<Coupon | null> {
  try {
    return await api.get<Coupon>('/api/coupons/active-welcome');
  } catch (error) {
    const status =
      typeof error === 'object' && error !== null && '_status' in error
        ? Number((error as { _status?: unknown })._status)
        : NaN;
    if (status === 404) return null;
    throw error;
  }
}
