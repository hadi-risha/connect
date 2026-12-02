import type { Types } from 'mongoose';
import type { AuthProvider, ReportReason, ReportStatus, Role, SessionCategory } from '../constants';
import type { IUser } from './user.interface';

/** A user as the admin sees them: everything except secrets. */
export interface AdminUserView {
  _id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl?: string;
  providers: AuthProvider[];
  isVerified: boolean;
  isBlocked: boolean;
  blockReason?: string;
  blockedAt?: Date;
  instructorApproved: boolean;
  lastLoginAt?: Date;
  lastSeenAt?: Date;
  createdAt: Date;
}

export type AdminUserRecord = IUser & { _id: Types.ObjectId };

export interface AdminUserDetail {
  user: AdminUserView;
  stats: {
    bookingsAsStudent: number;
    bookingsAsInstructor: number;
    sessionsCreated: number;
    reportsAgainst: number;
    reportsFiled: number;
    upcomingBookings: number;
  };
}

/** What blocking this person would cancel, shown before the admin confirms. */
export interface BlockPreview {
  /** Upcoming paid bookings that would be cancelled and refunded in full */
  bookingsToCancel: number;
  /** Unpaid seat holds that would be released */
  holdsToRelease: number;
  refundCents: number;
  /** Sessions that already started cannot be cancelled and are left to finish */
  inProgress: number;
  currency: string;
}

export interface BulkCancelResult {
  cancelled: number;
  releasedHolds: number;
  refundedCents: number;
  inProgress: number;
  /** Booking ids whose refund did not go through */
  failed: string[];
}

export interface DashboardData {
  users: {
    total: number;
    students: number;
    instructors: number;
    blocked: number;
    newLast7Days: number;
  };
  sessions: { active: number; archived: number };
  bookings: {
    total: number;
    upcoming: number;
    completed: number;
    cancelled: number;
    pendingPayment: number;
  };
  revenue: {
    currency: string;
    grossCents: number;
    refundedCents: number;
    netCents: number;
    last30DaysNetCents: number;
  };
  /** Things waiting for an admin */
  attention: { pendingApplications: number; openReports: number };
  /** One entry per day for the last 30 days, empty days included */
  daily: { date: string; bookings: number; netCents: number }[];
  topCategories: { category: SessionCategory; bookings: number }[];
  topInstructors: {
    instructorId: string;
    name: string;
    avatarUrl?: string;
    bookings: number;
    earnedCents: number;
  }[];
}

export interface ReportPerson {
  _id: string;
  name: string;
  email: string;
}

export interface ReportListItem {
  _id: string;
  reporter: ReportPerson;
  reported: ReportPerson;
  conversationId: string;
  messageId?: string;
  messageSnapshot?: string;
  reason: ReportReason;
  details?: string;
  status: ReportStatus;
  resolutionNote?: string;
  /** How many reports (any status) exist about the same person */
  reportsAboutReported: number;
  createdAt: Date;
}
