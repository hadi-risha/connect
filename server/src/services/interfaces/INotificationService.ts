import type { INotification, NewNotification } from '../../interfaces/notification.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';

export interface INotificationService {
  /**
   * Creates an in-app notification (and optionally an email).
   * It never throws: a problem here must not break the booking or approval that caused it.
   */
  notify(input: NewNotification): Promise<void>;

  list(
    userId: string,
    query: { page: number; limit: number; unreadOnly: boolean }
  ): Promise<PaginatedResult<INotification>>;
  unreadCount(userId: string): Promise<number>;
  markRead(userId: string, notificationId: string): Promise<void>;
  markAllRead(userId: string): Promise<number>;
  remove(userId: string, notificationId: string): Promise<void>;
}
