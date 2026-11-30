export type CouponStatus = 'activo' | 'inactivo' | 'expirado';

export type Coupon = {
  id: number;
  discount: number; // porcentaje 0-100
  // Se documentan los estados conocidos, pero se admite cualquier string:
  // los formularios de admin (CouponAdd/CouponUpdate) envían texto libre.
  status: CouponStatus | (string & {});
  expiringDate: string;
  isWelcome: boolean;
  isTemplate: boolean;
};

export type UserCouponStatus = 'active' | 'used' | 'expired';

export type UserCoupon = {
  id: number;
  user: number;
  coupon: Coupon;
  status: UserCouponStatus;
  assignedAt: string;
  /** Descuento congelado al momento de asignar (0-100). */
  discountAtAssignment: number;
  usedAt?: string | null;
};
