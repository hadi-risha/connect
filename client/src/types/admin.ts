import type { Message } from './chat';
import type { Application } from './instructor';

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: 'student' | 'instructor' | 'admin';
  providers: string[];
  isVerified: boolean;
  isBlocked: boolean;
  blockReason?: string;
  instructorApproved: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface AdminUserDetail {
  user: AdminUser;
  stats: {
    bookingsAsStudent: number; bookingsAsInstructor: number; sessionsCreated: number;
    reportsAgainst: number; reportsFiled: number; upcomingBookings: number;
  };
}

export interface BlockPreview {
  bookingsToCancel: number; holdsToRelease: number; refundCents: number; inProgress: number; currency: string;
}

export interface Dashboard {
  users: { total: number; students: number; instructors: number; blocked: number; newLast7Days: number };
  sessions: { active: number; archived: number };
  bookings: { total: number; upcoming: number; completed: number; cancelled: number; pendingPayment: number };
  revenue: { currency: string; grossCents: number; refundedCents: number; netCents: number; last30DaysNetCents: number };
  attention: { pendingApplications: number; openReports: number };
  daily: { date: string; bookings: number; netCents: number }[];
  topCategories: { category: string; bookings: number }[];
  topInstructors: { instructorId: string; name: string; bookings: number; earnedCents: number }[];
}

export interface AdminApplication extends Application {
  applicant: { _id: string; name: string; email: string };
}

export interface ReportItem {
  _id: string;
  reporter: { _id: string; name: string; email: string };
  reported: { _id: string; name: string; email: string };
  messageSnapshot?: string;
  reason: 'spam' | 'harassment' | 'inappropriate' | 'other';
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  reportsAboutReported: number;
  createdAt: string;
}

export interface ReportContext {
  report: ReportItem;
  messages: Message[];
  reportedMessageId?: string;
}

export interface AnnouncementItem {
  _id: string;
  title: string;
  message: string;
  audience: 'all' | 'students' | 'instructors';
  level: 'info' | 'warning';
  expiresAt?: string;
  recipientCount: number;
  createdAt: string;
}

export interface AiRating {
  _id: string;
  score: number;
  comment?: string;
  question: string;
  answer: string;
  user: { _id: string; name: string; email: string };
  createdAt: string;
}
