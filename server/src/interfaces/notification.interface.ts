import type { Types } from 'mongoose';
import type { AnnouncementLevel, NotificationAudience, NotificationType } from '../constants';

/** Ids the client uses to open the related page. */
export interface NotificationMeta {
  bookingId?: string;
  sessionId?: string;
  /** For reminders: when the session starts (UTC), so the client can show it in the viewer's zone */
  startAt?: string;
}

export interface INotification {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  meta?: NotificationMeta;
  isRead: boolean;
  readAt?: Date;
  /** Makes sending idempotent, e.g. one reminder per booking */
  dedupeKey?: string;
  announcementId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAnnouncement {
  title: string;
  message: string;
  audience: NotificationAudience;
  level: AnnouncementLevel;
  createdBy: Types.ObjectId;
  /** After this time it no longer shows as a banner */
  expiresAt?: Date;
  recipientCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISearchHistory {
  userId: Types.ObjectId;
  query: string;
  lastSearchedAt: Date;
}

export interface NewNotification {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  meta?: NotificationMeta;
  dedupeKey?: string;
  /** Also send an email (best effort, never blocks the action) */
  email?: boolean;
}
