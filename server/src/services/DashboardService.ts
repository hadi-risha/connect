import { BUSINESS } from '../config/business';
import type { DashboardData } from '../interfaces/admin.interface';
import type { IDashboardRepository } from '../repositories/interfaces/IDashboardRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import { addDays } from '../utils/time';
import type { IDashboardService } from './interfaces/IDashboardService';

const DAY_MS = 24 * 60 * 60 * 1000;
const CHART_DAYS = 30;

export class DashboardService implements IDashboardService {
  constructor(
    private readonly users: IUserRepository,
    private readonly figures: IDashboardRepository
  ) {}

  async get(): Promise<DashboardData> {
    const now = Date.now();
    const weekAgo = new Date(now - 7 * DAY_MS);
    const chartStart = new Date(now - (CHART_DAYS - 1) * DAY_MS);
    chartStart.setUTCHours(0, 0, 0, 0);
    const monthAgo = new Date(now - 30 * DAY_MS);

    const [
      userCounts,
      sessions,
      bookings,
      total,
      month,
      daily,
      categories,
      instructors,
      apps,
      reports,
    ] = await Promise.all([
      this.users.countSummary(weekAgo),
      this.figures.sessionCounts(),
      this.figures.bookingCounts(),
      this.figures.revenue(),
      this.figures.revenue(monthAgo),
      this.figures.dailyPaid(chartStart),
      this.figures.topCategories(5),
      this.figures.topInstructors(5),
      this.figures.pendingApplications(),
      this.figures.openReports(),
    ]);

    return {
      users: {
        total: userCounts.total,
        students: userCounts.students,
        instructors: userCounts.instructors,
        blocked: userCounts.blocked,
        newLast7Days: userCounts.newSince,
      },
      sessions,
      bookings,
      revenue: {
        currency: BUSINESS.CURRENCY,
        grossCents: total.grossCents,
        refundedCents: total.refundedCents,
        netCents: total.grossCents - total.refundedCents,
        last30DaysNetCents: month.grossCents - month.refundedCents,
      },
      attention: { pendingApplications: apps, openReports: reports },
      daily: this.fillDays(chartStart, daily),
      topCategories: categories,
      topInstructors: instructors,
    };
  }

  /** The chart needs a point for every day, including days with no sales. */
  private fillDays(
    start: Date,
    rows: { date: string; bookings: number; netCents: number }[]
  ): DashboardData['daily'] {
    const byDate = new Map(rows.map((r) => [r.date, r]));
    const first = start.toISOString().slice(0, 10);
    return Array.from({ length: CHART_DAYS }, (_, i) => {
      const date = addDays(first, i);
      const row = byDate.get(date);
      return { date, bookings: row?.bookings ?? 0, netCents: row?.netCents ?? 0 };
    });
  }
}
