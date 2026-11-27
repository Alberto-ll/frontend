import type { Pitch } from "./pitchType";
import type { UserData } from "./userData";
import type { Payment } from "./paymentType";

export type Reservation = {
  id: number;
  ReservationDate: string;
  ReservationTime: string;
  status?: string;
  pitchRating?: number;
  paymentExpiresAt?: string;
  originalAmount?: number;
  discountPercent?: number;
  totalAmount?: number;
  depositAmount?: number;
  userCouponId?: number; // solo para POST/PUT
  payments?: Payment[];
  createdAt?: string;
  pitch: Pitch; 
  user: UserData;
};
