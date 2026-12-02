import type { HydratedDocument, UpdateQuery } from 'mongoose';
import type { BookingTab } from '../../constants';
import type {
  BookingRow,
  EarningsSummary,
  IBooking,
  StudentOverview,
} from '../../interfaces/booking.interface';
import type { CategoryCount } from '../../interfaces/session.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { IBaseRepository } from './IBaseRepository';

export type BookingParty = 'student' | 'instructor';

export interface ListBookingsParams {
  party: BookingParty;
  userId: string;
  tab: BookingTab;
  page: number;
  limit: number;
}

export interface SlotRef {
  sessionId: string;
  startAt: Date;
}

export interface IBookingRepository extends IBaseRepository<IBooking> {
  /** Active bookings of one person that overlap the window [from, to). */
  findActiveForUserBetween(
    party: BookingParty,
    userId: string,
    from: Date,
    to: Date
  ): Promise<HydratedDocument<IBooking>[]>;

  /** Seats taken per slot start (epoch ms) for one session. */
  seatsTakenBySlot(sessionId: string, from: Date, to: Date): Promise<Map<number, number>>;

  findUpcomingActiveBySession(sessionId: string): Promise<HydratedDocument<IBooking>[]>;
  hasUpcomingActiveForUser(party: BookingParty, userId: string): Promise<boolean>;
  /** Sessions this student already has an upcoming booking for. */
  findUpcomingSessionIdsForStudent(studentId: string): Promise<string[]>;

  findByPaymentIntentId(paymentIntentId: string): Promise<HydratedDocument<IBooking> | null>;

  /**
   * Changes a booking only if it is still in the expected status.
   * Returns null when someone else got there first, which is what stops double refunds.
   */
  transition(
    id: string,
    expected: IBooking['status'],
    update: UpdateQuery<IBooking>
  ): Promise<HydratedDocument<IBooking> | null>;

  /** Unpaid bookings whose seat hold has run out. */
  findExpiredHolds(limit: number): Promise<HydratedDocument<IBooking>[]>;
  /** Marks confirmed bookings that have ended as completed and settles attendance. */
  completeFinished(): Promise<number>;

  /** Confirmed bookings that start inside (from, to], for reminders. */
  findConfirmedStartingBetween(
    from: Date,
    to: Date,
    limit: number
  ): Promise<HydratedDocument<IBooking>[]>;
  /** How many sessions the student booked per category (paid bookings only). */
  categoryCountsForStudent(studentId: string): Promise<CategoryCount[]>;

  /** Students who have a confirmed or completed booking with this instructor. */
  findStudentIdsOf(instructorId: string): Promise<string[]>;

  // ---- read models ----
  listDetailed(params: ListBookingsParams): Promise<PaginatedResult<BookingRow>>;
  findDetailed(id: string): Promise<BookingRow | null>;
  participantCounts(slots: SlotRef[]): Promise<Map<string, number>>;
  earnings(instructorId: string): Promise<EarningsSummary>;
  listStudentsOf(
    instructorId: string,
    page: number,
    limit: number
  ): Promise<PaginatedResult<StudentOverview>>;
}

export const slotKey = (sessionId: string, startAt: Date) => `${sessionId}_${startAt.getTime()}`;
