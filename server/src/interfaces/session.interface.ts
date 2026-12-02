import type { Types } from 'mongoose';
import type { SessionCategory, SessionStatus, SlotConflict } from '../constants';

export interface WeeklySlot {
  /** ISO weekday: 1 = Monday ... 7 = Sunday */
  weekday: number;
  /** Local start time in the session's time zone, "HH:mm" (24h) */
  startTime: string;
}

export interface SessionAvailability {
  /** IANA zone the instructor teaches in, e.g. "Asia/Kolkata" */
  timezone: string;
  weeklySlots: WeeklySlot[];
  /** Dates ("YYYY-MM-DD", instructor's zone) the instructor is unavailable */
  blockedDates: string[];
  /** How many days ahead students can book */
  bookingWindowDays: number;
}

export interface ISession {
  instructorId: Types.ObjectId;
  title: string;
  description: string;
  category: SessionCategory;
  /** Price per seat in the smallest currency unit (cents) */
  priceCents: number;
  currency: string;
  durationMinutes: number;
  /** 1 = individual session, more = group session */
  maxParticipants: number;
  thumbnailUrl?: string;
  availability: SessionAvailability;
  status: SessionStatus;
  createdAt: Date;
  updatedAt: Date;
}

/** A concrete, bookable occurrence of a session. Times are UTC; clients format them locally. */
export interface SessionSlot {
  startAt: string;
  endAt: string;
  seatsTotal: number;
  seatsLeft: number;
  conflict: SlotConflict | null;
  bookable: boolean;
}

export interface SessionInstructorSummary {
  _id: string;
  name: string;
  avatarUrl?: string;
  headline?: string;
}

export interface SessionListItem {
  _id: string;
  title: string;
  description: string;
  category: SessionCategory;
  priceCents: number;
  currency: string;
  durationMinutes: number;
  maxParticipants: number;
  thumbnailUrl?: string;
  createdAt: Date;
  instructor: SessionInstructorSummary;
}

export interface SessionDetail extends Omit<ISession, 'instructorId'> {
  _id: string;
  instructor: SessionInstructorSummary;
}

export interface CategoryCount {
  category: SessionCategory;
  count: number;
}
