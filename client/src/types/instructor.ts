import type { Category } from './session';
import type { BookingPerson } from './booking';

export interface InstructorDetails {
  headline: string;
  bio: string;
  expertise: Category[];
  experienceYears: number;
  languages: string[];
  education?: string;
}

export interface Application extends InstructorDetails {
  _id: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: string;
}

export interface MySession {
  _id: string;
  title: string;
  description: string;
  category: Category;
  priceCents: number;
  currency: string;
  durationMinutes: number;
  maxParticipants: number;
  thumbnailUrl?: string;
  status: 'active' | 'archived';
  availability: {
    timezone: string;
    weeklySlots: { weekday: number; startTime: string }[];
    blockedDates: string[];
    bookingWindowDays: number;
  };
}

export interface Earnings {
  currency: string;
  earnedCents: number;
  upcomingCents: number;
  refundedCents: number;
  completedCount: number;
  upcomingCount: number;
}

export interface StudentOverview {
  student: BookingPerson;
  bookings: number;
  lastSessionAt: string;
}
