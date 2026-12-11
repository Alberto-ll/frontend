import { api } from './api';

interface Reservation {
  id: number;
  ReservationDate: string;
  ReservationTime: string;
  status: string;
  user?: number | { id: number; name?: string };
  pitch?: number | { id: number };
  paymentExpiresAt?: string;
  totalAmount: number;
  depositAmount: number | null;
  originalAmount?: number;
  discountPercent?: number;
  userCouponId?: number; // solo para POST/PUT
  createdAt?: string;
}

export async function findAll(): Promise<Reservation[]> {
  return api.get<Reservation[]>('/api/reservations/findAll');
}

export async function findOne(id: number | string): Promise<Reservation> {
  return api.get<Reservation>(`/api/reservations/findOne/${id}`);
}

export async function findAllFromUser(userId: number | string): Promise<Reservation[]> {
  return api.get<Reservation[]>(`/api/reservations/findAllFromUser/${userId}`);
}

export async function findOccupiedSlotsByPitch(pitchId: number | string): Promise<Reservation[]> {
  return api.get<Reservation[]>(`/api/reservations/findOccupiedSlotsByPitch/${pitchId}`);
}

export async function findByBusiness(
  businessId: number | string,
  params?: Record<string, string | number | boolean | undefined | null>
): Promise<Reservation[]> {
  return api.get<Reservation[]>(`/api/reservations/findByBusiness/${businessId}`, params);
}

export async function add(data: Partial<Reservation>): Promise<Reservation> {
  return api.post<Reservation>('/api/reservations/add', data);
}

export async function update(id: number | string, data: Partial<Reservation>): Promise<Reservation> {
  return api.put<Reservation>(`/api/reservations/update/${id}`, data);
}

/**
 * Cancela una reserva. `force` confirma la cancelación cuando el backend
 * detecta un pago `in_process` (409 PAYMENT_IN_PROCESS sin el flag).
 */
export async function cancel(
  id: number | string,
  options?: { force?: boolean }
): Promise<Reservation> {
  return api.put<Reservation>(
    `/api/reservations/cancel/${id}`,
    options?.force ? { force: true } : undefined
  );
}

/**
 * Confirmación manual TEMPORAL del hold de pago.
 * Se reemplazará por el webhook de Mercado Pago en la iteración de pagos.
 */
export async function confirm(id: number | string): Promise<Reservation> {
  return api.put<Reservation>(`/api/reservations/confirm/${id}`);
}

export async function remove(id: number | string): Promise<void> {
  return api.del<void>(`/api/reservations/remove/${id}`);
}

export async function rate(id: number, rating: number): Promise<Reservation> {
  return api.put<Reservation>(`/api/reservations/rate/${id}`, { rating });
}
