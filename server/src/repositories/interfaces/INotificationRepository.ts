import type { INotification, NewNotification } from '../../interfaces/notification.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface ListNotificationsParams {
  userId: string;
  page: number;
  limit: number;
  unreadOnly: boolean;
}

export interface INotificationRepository extends IBaseRepository<INotification> {
  /** Returns false when a notification with the same dedupeKey already exists. */
  createUnique(data: NewNotification): Promise<boolean>;
  listForUser(params: ListNotificationsParams): Promise<PaginatedResult<INotification>>;
  unreadCount(userId: string): Promise<number>;
  markRead(userId: string, id: string): Promise<boolean>;
  markAllRead(userId: string): Promise<number>;
  deleteOwned(userId: string, id: string): Promise<boolean>;

  /** One notification per user for an announcement. Returns how many were created. */
  insertForAnnouncement(
    userIds: string[],
    announcementId: string,
    content: Pick<INotification, 'type' | 'title' | 'message'>
  ): Promise<number>;
  updateByAnnouncement(
    announcementId: string,
    content: Pick<INotification, 'title' | 'message'>
  ): Promise<void>;
  deleteByAnnouncement(announcementId: string): Promise<void>;
}
