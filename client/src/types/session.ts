export enum SlotConflict {
  INSTRUCTOR_BUSY = 'instructor_busy',
  STUDENT_BUSY = 'student_busy',
  ALREADY_BOOKED = 'already_booked',
}

export const CATEGORIES = [
  'Science',
  'Technology',
  'Mathematics',
  'History',
  'Languages',
  'Business',
  'Finance',
  'Personal development',
  'Arts',
] as const;
export type Category = (typeof CATEGORIES)[number];

export type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'duration_asc';

export interface InstructorSummary {
  _id: string;
  name: string;
  avatarUrl?: string;
  headline?: string;
}

export interface SessionListItem {
  _id: string;
  title: string;
  description: string;
  category: Category;
  priceCents: number;
  currency: string;
  durationMinutes: number;
  maxParticipants: number;
  thumbnailUrl?: string;
  createdAt: string;
  instructor: InstructorSummary;
}

export interface SessionDetail extends Omit<SessionListItem, 'createdAt'> {
  availability: {
    timezone: string;
    weeklySlots: { weekday: number; startTime: string }[];
    blockedDates: string[];
    bookingWindowDays: number;
  };
}

export interface SessionSlot {
  startAt: string;
  endAt: string;
  seatsTotal: number;
  seatsLeft: number;
  conflict: SlotConflict | null;
  bookable: boolean;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CategoryCount {
  category: Category;
  count: number;
}

export interface PublicInstructor {
  id: string;
  name: string;
  avatarUrl?: string;
  timezone: string;
  profile: {
    headline: string;
    bio: string;
    expertise: Category[];
    experienceYears: number;
    languages: string[];
    education?: string;
  };
}
