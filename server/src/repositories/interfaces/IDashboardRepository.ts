import type { SessionCategory } from '../../constants';

export interface RevenueTotals {
  grossCents: number;
  refundedCents: number;
}

export interface DailyRow {
  /** "YYYY-MM-DD" in UTC */
  date: string;
  bookings: number;
  netCents: number;
}

/**
 * Read-only figures that combine several collections, so this one does not extend the
 * single-collection BaseRepository.
 */
export interface IDashboardRepository {
  sessionCounts(): Promise<{ active: number; archived: number }>;
  bookingCounts(): Promise<{
    total: number;
    upcoming: number;
    completed: number;
    cancelled: number;
    pendingPayment: number;
  }>;
  revenue(since?: Date): Promise<RevenueTotals>;
  /** Only days that had paid bookings. The caller fills in the empty ones. */
  dailyPaid(since: Date): Promise<DailyRow[]>;
  topCategories(limit: number): Promise<{ category: SessionCategory; bookings: number }[]>;
  topInstructors(limit: number): Promise<
    {
      instructorId: string;
      name: string;
      avatarUrl?: string;
      bookings: number;
      earnedCents: number;
    }[]
  >;
  pendingApplications(): Promise<number>;
  openReports(): Promise<number>;
}
