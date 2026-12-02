export type CouponStatus = 'activo' | 'inactivo' | 'expirado';

export type Coupon = {
  id: number;
  discount: number; // porcentaje 0-100
  // Se documentan los estados conocidos, pero se admite cualquier string:
  // los formularios de admin (CouponAdd/CouponUpdate) envían texto libre.
  status: CouponStatus | (string & {});
  /**
   * Fecha de vencimiento del cupón (date-only YYYY-MM-DD).
   * El backend puede enviar un ISO UTC completo o YYYY-MM-DD; `formatDateOnly`
   * tolera ambos formatos y descarta la parte horaria.
   */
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
  /** Fecha/hora en que el cupón fue asignado al usuario (instante UTC). */
  assignedAt: string;
  /** Descuento congelado al momento de asignar (0-100). */
  discountAtAssignment: number;
  /**
   * Fecha/hora en que el cupón fue usado (instante UTC).
   * `null` o ausente si todavía no se usó.
   */
  usedAt?: string | null;
};
