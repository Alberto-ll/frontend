import { api } from './api';
import type { UserCoupon } from '../types/couponType';

export type { UserCoupon };

export async function getAll(): Promise<UserCoupon[]> {
  return api.get<UserCoupon[]>('/api/user-coupons/getAll');
}

export async function getOne(id: number | string): Promise<UserCoupon> {
  return api.get<UserCoupon>(`/api/user-coupons/getOne/${id}`);
}

export async function findByUser(userId: number | string): Promise<UserCoupon[]> {
  return api.get<UserCoupon[]>(`/api/user-coupons/user/${userId}`);
}

export async function assign(userId: number | string, couponId: number | string): Promise<UserCoupon> {
  return api.post<UserCoupon>('/api/user-coupons/assign', { userId, couponId });
}

/** Asigna un cupón existente a un usuario (solo admin). */
export async function assignCoupon(userId: number, couponId: number): Promise<UserCoupon> {
  return api.post<UserCoupon>('/api/user-coupons/assign', { userId, couponId });
}

export async function updateStatus(id: number | string, status: UserCoupon['status']): Promise<UserCoupon> {
  return api.patch<UserCoupon>(`/api/user-coupons/updateStatus/${id}`, { status });
}

export async function remove(id: number | string): Promise<void> {
  return api.del<void>(`/api/user-coupons/remove/${id}`);
}

/** Revoca (elimina) la asignación de un cupón (solo admin). */
export async function revokeCoupon(userCouponId: number): Promise<void> {
  return api.del<void>(`/api/user-coupons/remove/${userCouponId}`);
}
