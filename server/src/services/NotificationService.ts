import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';
import type { IEmailService } from '../integrations/email.service';
import type { IRealtimeGateway } from '../integrations/realtime.gateway';
import type { INotification, NewNotification } from '../interfaces/notification.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type { INotificationRepository } from '../repositories/interfaces/INotificationRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import type { INotificationService } from './interfaces/INotificationService';

export class NotificationService implements INotificationService {
  constructor(
    private readonly notifications: INotificationRepository,
    private readonly users: IUserRepository,
    private readonly email: IEmailService,
    private readonly realtime: IRealtimeGateway
  ) {}

  async notify(input: NewNotification): Promise<void> {
    try {
      const created = await this.notifications.createUnique(input);
      // a repeated dedupeKey means it was already sent: no second push, no second email
      if (!created) return;

      this.realtime.emitToUser(input.userId, 'notification:new', {
        type: input.type,
        title: input.title,
        message: input.message,
        meta: input.meta,
        unreadCount: await this.notifications.unreadCount(input.userId),
      });
      if (input.email) await this.sendEmail(input);
    } catch (err) {
      logger.error(`Could not create notification for ${input.userId}`, err);
    }
  }

  list(
    userId: string,
    query: { page: number; limit: number; unreadOnly: boolean }
  ): Promise<PaginatedResult<INotification>> {
    return this.notifications.listForUser({ userId, ...query });
  }

  unreadCount(userId: string): Promise<number> {
    return this.notifications.unreadCount(userId);
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    if (!(await this.notifications.markRead(userId, notificationId))) {
      throw ApiError.notFound('Notification not found');
    }
  }

  markAllRead(userId: string): Promise<number> {
    return this.notifications.markAllRead(userId);
  }

  async remove(userId: string, notificationId: string): Promise<void> {
    if (!(await this.notifications.deleteOwned(userId, notificationId))) {
      throw ApiError.notFound('Notification not found');
    }
  }

  private async sendEmail(input: NewNotification): Promise<void> {
    try {
      const user = await this.users.findById(input.userId);
      if (!user || user.isBlocked) return;
      await this.email.sendNotice(user.email, user.name, input.title, input.message);
    } catch {
      // already logged by the email service; the in-app notification is what counts
    }
  }
}
