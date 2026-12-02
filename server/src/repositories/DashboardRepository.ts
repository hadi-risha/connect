import {
  BookingStatus,
  InstructorApplicationStatus,
  PaymentStatus,
  ReportStatus,
  SessionStatus,
  type SessionCategory,
} from '../constants';
import { BookingModel } from '../models/Booking.model';
import { ChatReportModel } from '../models/ChatReport.model';
import { InstructorApplicationModel } from '../models/InstructorApplication.model';
import { SessionModel } from '../models/Session.model';
import type {
  DailyRow,
  IDashboardRepository,
  RevenueTotals,
} from './interfaces/IDashboardRepository';

const PAID = [PaymentStatus.SUCCEEDED, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED];
const KEPT = { $subtract: ['$amountCents', '$refundedCents'] };

export class DashboardRepository implements IDashboardRepository {
  async sessionCounts() {
    const [active, archived] = await Promise.all([
      SessionModel.countDocuments({ status: SessionStatus.ACTIVE }),
      SessionModel.countDocuments({ status: SessionStatus.ARCHIVED }),
    ]);
    return { active, archived };
  }

  async bookingCounts() {
    const now = new Date();
    const [total, upcoming, completed, cancelled, pendingPayment] = await Promise.all([
      BookingModel.countDocuments({ paymentStatus: { $in: PAID } }),
      BookingModel.countDocuments({ status: BookingStatus.CONFIRMED, endAt: { $gt: now } }),
      BookingModel.countDocuments({ status: BookingStatus.COMPLETED }),
      BookingModel.countDocuments({
        status: BookingStatus.CANCELLED,
        paymentStatus: { $in: PAID },
      }),
      BookingModel.countDocuments({
        status: BookingStatus.PENDING_PAYMENT,
        holdExpiresAt: { $gt: now },
      }),
    ]);
    return { total, upcoming, completed, cancelled, pendingPayment };
  }

  async revenue(since?: Date): Promise<RevenueTotals> {
    const [row] = await BookingModel.aggregate<RevenueTotals>([
      { $match: { paymentStatus: { $in: PAID }, ...(since && { paidAt: { $gte: since } }) } },
      {
        $group: {
          _id: null,
          grossCents: { $sum: '$amountCents' },
          refundedCents: { $sum: '$refundedCents' },
        },
      },
    ]);
    return { grossCents: row?.grossCents ?? 0, refundedCents: row?.refundedCents ?? 0 };
  }

  dailyPaid(since: Date): Promise<DailyRow[]> {
    return BookingModel.aggregate<DailyRow>([
      { $match: { paymentStatus: { $in: PAID }, paidAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt', timezone: 'UTC' } },
          bookings: { $sum: 1 },
          netCents: { $sum: KEPT },
        },
      },
      { $project: { _id: 0, date: '$_id', bookings: 1, netCents: 1 } },
      { $sort: { date: 1 } },
    ]);
  }

  async topCategories(limit: number) {
    const rows = await BookingModel.aggregate<{ _id: SessionCategory; bookings: number }>([
      { $match: { status: { $in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] } } },
      { $lookup: { from: 'sessions', localField: 'sessionId', foreignField: '_id', as: 's' } },
      { $unwind: '$s' },
      { $group: { _id: '$s.category', bookings: { $sum: 1 } } },
      { $sort: { bookings: -1 } },
      { $limit: limit },
    ]);
    return rows.map((r) => ({ category: r._id, bookings: r.bookings }));
  }

  async topInstructors(limit: number) {
    const rows = await BookingModel.aggregate<{
      instructorId: string;
      name: string;
      avatarUrl?: string;
      bookings: number;
      earnedCents: number;
    }>([
      { $match: { paymentStatus: { $in: PAID } } },
      {
        $group: {
          _id: '$instructorId',
          bookings: { $sum: 1 },
          earnedCents: { $sum: KEPT },
        },
      },
      { $sort: { earnedCents: -1 } },
      { $limit: limit },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
      { $unwind: '$u' },
      {
        $project: {
          _id: 0,
          instructorId: { $toString: '$_id' },
          name: '$u.name',
          avatarUrl: '$u.avatarUrl',
          bookings: 1,
          earnedCents: 1,
        },
      },
    ]);
    return rows;
  }

  pendingApplications(): Promise<number> {
    return InstructorApplicationModel.countDocuments({
      status: InstructorApplicationStatus.PENDING,
    });
  }

  openReports(): Promise<number> {
    return ChatReportModel.countDocuments({ status: ReportStatus.OPEN });
  }
}
