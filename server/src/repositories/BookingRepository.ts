import type { HydratedDocument, QueryFilter } from 'mongoose';
import { Types } from 'mongoose';
import { BookingStatus } from '../constants';
import type { IBooking } from '../interfaces/booking.interface';
import { BookingModel } from '../models/Booking.model';
import { BaseRepository } from './BaseRepository';
import type { BookingParty, IBookingRepository } from './interfaces/IBookingRepository';

/**
 * A booking blocks time/seats when it is confirmed, or when it is waiting for
 * payment and its hold has not run out yet.
 */
const activeNow = (): QueryFilter<IBooking> => ({
  $or: [
    { status: BookingStatus.CONFIRMED },
    { status: BookingStatus.PENDING_PAYMENT, holdExpiresAt: { $gt: new Date() } },
  ],
});

const partyField = (party: BookingParty) => (party === 'student' ? 'studentId' : 'instructorId');

export class BookingRepository extends BaseRepository<IBooking> implements IBookingRepository {
  constructor() {
    super(BookingModel);
  }

  findActiveForUserBetween(
    party: BookingParty,
    userId: string,
    from: Date,
    to: Date
  ): Promise<HydratedDocument<IBooking>[]> {
    return this.model
      .find({
        [partyField(party)]: userId,
        startAt: { $lt: to },
        endAt: { $gt: from },
        ...activeNow(),
      })
      .exec();
  }

  async seatsTakenBySlot(sessionId: string, from: Date, to: Date): Promise<Map<number, number>> {
    const rows = await this.model.aggregate<{ _id: Date; seats: number }>([
      {
        $match: {
          sessionId: new Types.ObjectId(sessionId),
          startAt: { $gte: from, $lt: to },
          ...activeNow(),
        },
      },
      { $group: { _id: '$startAt', seats: { $sum: 1 } } },
    ]);
    return new Map(rows.map((r) => [r._id.getTime(), r.seats]));
  }

  findUpcomingActiveBySession(sessionId: string): Promise<HydratedDocument<IBooking>[]> {
    return this.model.find({ sessionId, endAt: { $gt: new Date() }, ...activeNow() }).exec();
  }

  async hasUpcomingActiveForUser(party: BookingParty, userId: string): Promise<boolean> {
    return this.exists({
      [partyField(party)]: userId,
      endAt: { $gt: new Date() },
      ...activeNow(),
    });
  }

  async findUpcomingSessionIdsForStudent(studentId: string): Promise<string[]> {
    const ids = await this.model
      .distinct('sessionId', { studentId, endAt: { $gt: new Date() }, ...activeNow() })
      .exec();
    return ids.map(String);
  }
}
