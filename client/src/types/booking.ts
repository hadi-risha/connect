export type BookingStatus = 'pending_payment' | 'confirmed' | 'completed' | 'cancelled';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'partially_refunded' | 'refunded';

export interface BookingPerson {
  _id: string;
  name: string;
  avatarUrl?: string;
  timezone?: string;
  bio?: string;
}

export interface Booking {
  _id: string;
  startAt: string;
  endAt: string;
  amountCents: number;
  currency: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  refundedCents: number;
  holdExpiresAt?: string;
  cancelReason?: string;
  cancelledBy?: string;
  session: {
    _id: string;
    title: string;
    category: string;
    thumbnailUrl?: string;
    durationMinutes: number;
    maxParticipants: number;
  };
  instructor: BookingPerson;
  student: BookingPerson;
  participantCount?: number;
  canCancel: boolean;
  clientSecret?: string;
}
