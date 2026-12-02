import type { Types } from 'mongoose';
import type { CallWindow } from './call.interface';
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
  /** Stripe PaymentIntent id */
  paymentIntentId?: string;
  paidAt?: Date;
  refundedCents: number;
  /** Time spent in the video call, filled in by the call room */
  attendedSeconds: number;
  /** An unpaid booking keeps its seat only until this time */
  holdExpiresAt?: Date;
  cancelledBy?: CancellationBy;
  cancelReason?: string;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingSessionSummary {
  _id: string;
  title: string;
  category: string;
  thumbnailUrl?: string;
  durationMinutes: number;
  maxParticipants: number;
}

export interface BookingPerson {
  _id: string;
  name: string;
  avatarUrl?: string;
  timezone?: string;
  bio?: string;
}

/** A booking as the app shows it, with the session and people attached. */
export interface BookingView extends Omit<
  IBooking,
  'sessionId' | 'instructorId' | 'studentId' | 'paymentIntentId'
> {
  _id: string;
  session: BookingSessionSummary;
  instructor: BookingPerson;
  student: BookingPerson;
  /** How many students are on this slot. Only a count, never who. Set for group sessions. */
  participantCount?: number;
  canCancel: boolean;
  /** Set for upcoming confirmed bookings: when the video room is open */
  call?: CallWindow;
  /** Present only while an unpaid booking can still be paid */
  clientSecret?: string;
}

export interface EarningsSummary {
  currency: string;
  /** Money the instructor keeps from finished sessions and late-cancelled bookings */
  earnedCents: number;
  /** Paid, still to be taught */
  upcomingCents: number;
  refundedCents: number;
  completedCount: number;
  upcomingCount: number;
}

export interface StudentOverview {
  student: BookingPerson;
  bookings: number;
  lastSessionAt: Date;
}

/** What the repository returns, before the service adds computed fields. */
export type BookingRow = Omit<BookingView, 'canCancel' | 'participantCount' | 'clientSecret'>;
