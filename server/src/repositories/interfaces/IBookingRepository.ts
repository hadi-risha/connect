import type { HydratedDocument } from 'mongoose';
import type { IBooking } from '../../interfaces/booking.interface';
import type { IBaseRepository } from './IBaseRepository';

export type BookingParty = 'student' | 'instructor';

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
}
