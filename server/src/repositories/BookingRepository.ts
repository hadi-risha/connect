import type {
  HydratedDocument,
  PipelineStage,
  QueryFilter,
  UpdateQuery,
  UpdateWithAggregationPipeline,
} from 'mongoose';
import { Types } from 'mongoose';
import { BUSINESS } from '../config/business';
import { AttendanceStatus, BookingStatus, BookingTab, PaymentStatus } from '../constants';
import type {
  BookingRow,
  EarningsSummary,
  IBooking,
  StudentOverview,
} from '../interfaces/booking.interface';
import type { CategoryCount } from '../interfaces/session.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import { BookingModel } from '../models/Booking.model';
import { BaseRepository } from './BaseRepository';
import {
  slotKey,
  type BookingParty,
  type IBookingRepository,
  type ListBookingsParams,
  type SlotRef,
} from './interfaces/IBookingRepository';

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

/** Bookings that give a place in the call: confirmed, or completed a moment ago. */
const ATTENDABLE: BookingStatus[] = [BookingStatus.CONFIRMED, BookingStatus.COMPLETED];

const partyField = (party: BookingParty) => (party === 'student' ? 'studentId' : 'instructorId');

const PAID: PaymentStatus[] = [
  PaymentStatus.SUCCEEDED,
  PaymentStatus.PARTIALLY_REFUNDED,
  PaymentStatus.REFUNDED,
];

/** Which bookings a tab shows, and in which order. */
function tabQuery(tab: BookingTab): {
  filter: Record<string, unknown>;
  sort: Record<string, 1 | -1>;
} {
  const now = new Date();
  switch (tab) {
    case BookingTab.UPCOMING:
      return {
        filter: { status: BookingStatus.CONFIRMED, endAt: { $gt: now } },
        sort: { startAt: 1 },
      };
    case BookingTab.PENDING:
      return {
        filter: { status: BookingStatus.PENDING_PAYMENT, holdExpiresAt: { $gt: now } },
        sort: { createdAt: -1 },
      };
    case BookingTab.COMPLETED:
      return {
        filter: {
          $or: [
            { status: BookingStatus.COMPLETED },
            { status: BookingStatus.CONFIRMED, endAt: { $lte: now } },
          ],
        },
        sort: { startAt: -1 },
      };
    case BookingTab.CANCELLED:
      // Unpaid bookings that were abandoned or timed out are not shown, only ones that were paid for.
      return {
        filter: { status: BookingStatus.CANCELLED, paymentStatus: { $in: PAID } },
        sort: { cancelledAt: -1 },
      };
  }
}

const person = (field: string) => ({
  _id: { $toString: `$${field}._id` },
  name: `$${field}.name`,
  avatarUrl: `$${field}.avatarUrl`,
  timezone: `$${field}.timezone`,
  bio: `$${field}.bio`,
});

/** Attach session, instructor and student to each booking. */
const joinDetails: PipelineStage.FacetPipelineStage[] = [
  { $lookup: { from: 'sessions', localField: 'sessionId', foreignField: '_id', as: 'session' } },
  { $unwind: '$session' },
  { $lookup: { from: 'users', localField: 'instructorId', foreignField: '_id', as: 'instructor' } },
  { $unwind: '$instructor' },
  { $lookup: { from: 'users', localField: 'studentId', foreignField: '_id', as: 'student' } },
  { $unwind: '$student' },
  {
    $project: {
      _id: { $toString: '$_id' },
      status: 1,
      paymentStatus: 1,
      attendance: 1,
      attendedSeconds: 1,
      startAt: 1,
      endAt: 1,
      amountCents: 1,
      refundedCents: 1,
      currency: 1,
      holdExpiresAt: 1,
      paidAt: 1,
      cancelledBy: 1,
      cancelReason: 1,
      cancelledAt: 1,
      createdAt: 1,
      updatedAt: 1,
      session: {
        _id: { $toString: '$session._id' },
        title: '$session.title',
        category: '$session.category',
        thumbnailUrl: '$session.thumbnailUrl',
        durationMinutes: '$session.durationMinutes',
        maxParticipants: '$session.maxParticipants',
      },
      instructor: person('instructor'),
      student: person('student'),
    },
  },
];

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

  findByPaymentIntentId(paymentIntentId: string): Promise<HydratedDocument<IBooking> | null> {
    return this.model.findOne({ paymentIntentId }).exec();
  }

  transition(
    id: string,
    expected: IBooking['status'],
    update: UpdateQuery<IBooking>
  ): Promise<HydratedDocument<IBooking> | null> {
    return this.model.findOneAndUpdate({ _id: id, status: expected }, update, { new: true }).exec();
  }

  findExpiredHolds(limit: number): Promise<HydratedDocument<IBooking>[]> {
    return this.model
      .find({ status: BookingStatus.PENDING_PAYMENT, holdExpiresAt: { $lte: new Date() } })
      .limit(limit)
      .exec();
  }

  async completeFinished(): Promise<number> {
    const sessionSeconds = { $divide: [{ $subtract: ['$endAt', '$startAt'] }, 1000] };
    const pipeline: UpdateWithAggregationPipeline = [
      {
        $set: {
          status: BookingStatus.COMPLETED,
          attendance: {
            $cond: [
              {
                $gte: [
                  '$attendedSeconds',
                  { $multiply: [BUSINESS.ATTENDANCE_THRESHOLD, sessionSeconds] },
                ],
              },
              AttendanceStatus.ATTENDED,
              AttendanceStatus.NO_SHOW,
            ],
          },
        },
      },
    ];
    const res = await this.model
      .updateMany({ status: BookingStatus.CONFIRMED, endAt: { $lte: new Date() } }, pipeline, {
        updatePipeline: true,
      })
      .exec();
    return res.modifiedCount;
  }

  findConfirmedStartingBetween(
    from: Date,
    to: Date,
    limit: number
  ): Promise<HydratedDocument<IBooking>[]> {
    return this.model
      .find({ status: BookingStatus.CONFIRMED, startAt: { $gt: from, $lte: to } })
      .sort('startAt')
      .limit(limit)
      .exec();
  }

  async categoryCountsForStudent(studentId: string): Promise<CategoryCount[]> {
    const rows = await this.model.aggregate<{ _id: CategoryCount['category']; count: number }>([
      {
        $match: {
          studentId: new Types.ObjectId(studentId),
          status: { $in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
        },
      },
      { $lookup: { from: 'sessions', localField: 'sessionId', foreignField: '_id', as: 's' } },
      { $unwind: '$s' },
      { $group: { _id: '$s.category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    return rows.map((r) => ({ category: r._id, count: r.count }));
  }

  async findStudentIdsOf(instructorId: string): Promise<string[]> {
    const ids = await this.model
      .distinct('studentId', {
        instructorId,
        status: { $in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
      })
      .exec();
    return ids.map(String);
  }

  findAttendableForSlot(sessionId: string, startAt: Date): Promise<HydratedDocument<IBooking>[]> {
    return this.model.find({ sessionId, startAt, status: { $in: ATTENDABLE } }).exec();
  }

  findAttendableForStudentSlot(
    sessionId: string,
    startAt: Date,
    studentId: string
  ): Promise<HydratedDocument<IBooking> | null> {
    return this.model
      .findOne({ sessionId, startAt, studentId, status: { $in: ATTENDABLE } })
      .exec();
  }

  async addAttendance(bookingId: string, seconds: number): Promise<void> {
    await this.model.updateOne({ _id: bookingId }, { $inc: { attendedSeconds: seconds } }).exec();
  }

  findUpcomingForUser(userId: string): Promise<HydratedDocument<IBooking>[]> {
    const now = new Date();
    return this.model
      .find({
        $and: [
          { $or: [{ studentId: userId }, { instructorId: userId }] },
          { startAt: { $gt: now } },
          activeNow(),
        ],
      })
      .sort('startAt')
      .exec();
  }

  countInProgressForUser(userId: string): Promise<number> {
    const now = new Date();
    return this.model
      .countDocuments({
        $or: [{ studentId: userId }, { instructorId: userId }],
        status: BookingStatus.CONFIRMED,
        startAt: { $lte: now },
        endAt: { $gt: now },
      })
      .exec();
  }

  // ---- read models ----

  async listDetailed(params: ListBookingsParams): Promise<PaginatedResult<BookingRow>> {
    const { filter, sort } = tabQuery(params.tab);
    const skip = (params.page - 1) * params.limit;

    const [result] = await this.model.aggregate<{ items: BookingRow[]; total: { n: number }[] }>([
      { $match: { [partyField(params.party)]: new Types.ObjectId(params.userId), ...filter } },
      { $sort: sort },
      {
        $facet: {
          items: [{ $skip: skip }, { $limit: params.limit }, ...joinDetails],
          total: [{ $count: 'n' }],
        },
      },
    ]);

    const total = result.total[0]?.n ?? 0;
    return {
      items: result.items,
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    };
  }

  async findDetailed(id: string): Promise<BookingRow | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const [row] = await this.model.aggregate<BookingRow>([
      { $match: { _id: new Types.ObjectId(id) } },
      ...joinDetails,
    ]);
    return row ?? null;
  }

  async participantCounts(slots: SlotRef[]): Promise<Map<string, number>> {
    if (slots.length === 0) return new Map();
    const rows = await this.model.aggregate<{ _id: { s: Types.ObjectId; t: Date }; n: number }>([
      {
        $match: {
          status: { $in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
          $or: slots.map((s) => ({
            sessionId: new Types.ObjectId(s.sessionId),
            startAt: s.startAt,
          })),
        },
      },
      { $group: { _id: { s: '$sessionId', t: '$startAt' }, n: { $sum: 1 } } },
    ]);
    return new Map(rows.map((r) => [slotKey(r._id.s.toString(), r._id.t), r.n]));
  }

  async earnings(instructorId: string): Promise<EarningsSummary> {
    const kept = { $subtract: ['$amountCents', '$refundedCents'] };
    const [row] = await this.model.aggregate<Omit<EarningsSummary, 'currency'>>([
      { $match: { instructorId: new Types.ObjectId(instructorId), paymentStatus: { $in: PAID } } },
      {
        $group: {
          _id: null,
          earnedCents: {
            $sum: {
              $cond: [
                { $in: ['$status', [BookingStatus.COMPLETED, BookingStatus.CANCELLED]] },
                kept,
                0,
              ],
            },
          },
          upcomingCents: {
            $sum: { $cond: [{ $eq: ['$status', BookingStatus.CONFIRMED] }, kept, 0] },
          },
          refundedCents: { $sum: '$refundedCents' },
          completedCount: {
            $sum: { $cond: [{ $eq: ['$status', BookingStatus.COMPLETED] }, 1, 0] },
          },
          upcomingCount: { $sum: { $cond: [{ $eq: ['$status', BookingStatus.CONFIRMED] }, 1, 0] } },
        },
      },
      { $project: { _id: 0 } },
    ]);

    return {
      currency: BUSINESS.CURRENCY,
      earnedCents: row?.earnedCents ?? 0,
      upcomingCents: row?.upcomingCents ?? 0,
      refundedCents: row?.refundedCents ?? 0,
      completedCount: row?.completedCount ?? 0,
      upcomingCount: row?.upcomingCount ?? 0,
    };
  }

  async listStudentsOf(
    instructorId: string,
    page: number,
    limit: number
  ): Promise<PaginatedResult<StudentOverview>> {
    const [result] = await this.model.aggregate<{
      items: StudentOverview[];
      total: { n: number }[];
    }>([
      {
        $match: {
          instructorId: new Types.ObjectId(instructorId),
          status: { $in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
        },
      },
      { $group: { _id: '$studentId', bookings: { $sum: 1 }, lastSessionAt: { $max: '$startAt' } } },
      { $sort: { lastSessionAt: -1 } },
      {
        $facet: {
          items: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
            { $unwind: '$u' },
            {
              $project: {
                _id: 0,
                bookings: 1,
                lastSessionAt: 1,
                student: {
                  _id: { $toString: '$u._id' },
                  name: '$u.name',
                  avatarUrl: '$u.avatarUrl',
                  timezone: '$u.timezone',
                  bio: '$u.bio',
                },
              },
            },
          ],
          total: [{ $count: 'n' }],
        },
      },
    ]);

    const total = result.total[0]?.n ?? 0;
    return {
      items: result.items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}
