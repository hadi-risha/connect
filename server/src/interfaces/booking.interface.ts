import type { Types } from 'mongoose';
import type { AttendanceStatus, BookingStatus, CancellationBy, PaymentStatus } from '../constants';

export interface IBooking {
  sessionId: Types.ObjectId;
  instructorId: Types.ObjectId;
  studentId: Types.ObjectId;
  /** Start and end of the booked slot, UTC */
  startAt: Date;
  endAt: Date;
  amountCents: number;
  currency: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  attendance: AttendanceStatus;
  /** An unpaid booking keeps its seat only until this time */
  holdExpiresAt?: Date;
  cancelledBy?: CancellationBy;
  cancelReason?: string;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
