import { Types } from 'mongoose';
import type { INotification, NewNotification } from '../interfaces/notification.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import { NotificationModel } from '../models/Notification.model';
import { BaseRepository } from './BaseRepository';
import type {
  INotificationRepository,
  ListNotificationsParams,
} from './interfaces/INotificationRepository';

const DUPLICATE_KEY = 11000;
const INSERT_BATCH = 500;

export class NotificationRepository
  extends BaseRepository<INotification>
  implements INotificationRepository
{
  constructor() {
    super(NotificationModel);
  }

  async createUnique(data: NewNotification): Promise<boolean> {
    try {
      await this.model.create({
        userId: new Types.ObjectId(data.userId),
        type: data.type,
        title: data.title,
        message: data.message,
        meta: data.meta,
        dedupeKey: data.dedupeKey,
        isRead: false,
      });
      return true;
    } catch (err) {
      if ((err as { code?: number }).code === DUPLICATE_KEY) return false;
      throw err;
    }
  }

  listForUser(params: ListNotificationsParams): Promise<PaginatedResult<INotification>> {
    return this.findPaginated(
      { userId: params.userId, ...(params.unreadOnly && { isRead: false }) },
      { page: params.page, limit: params.limit, sort: '-createdAt' }
    );
  }

  unreadCount(userId: string): Promise<number> {
    return this.count({ userId, isRead: false });
  }

  async markRead(userId: string, id: string): Promise<boolean> {
    const res = await this.model
      .updateOne({ _id: id, userId }, { $set: { isRead: true, readAt: new Date() } })
      .exec();
    return res.matchedCount === 1;
  }

  async markAllRead(userId: string): Promise<number> {
    const res = await this.model
      .updateMany({ userId, isRead: false }, { $set: { isRead: true, readAt: new Date() } })
      .exec();
    return res.modifiedCount;
  }

  async deleteOwned(userId: string, id: string): Promise<boolean> {
    const res = await this.model.deleteOne({ _id: id, userId }).exec();
    return res.deletedCount === 1;
  }

  async insertForAnnouncement(
    userIds: string[],
    announcementId: string,
    content: Pick<INotification, 'type' | 'title' | 'message'>
  ): Promise<number> {
    let created = 0;
    for (let i = 0; i < userIds.length; i += INSERT_BATCH) {
      const batch = userIds.slice(i, i + INSERT_BATCH).map((id) => ({
        userId: new Types.ObjectId(id),
        announcementId: new Types.ObjectId(announcementId),
        isRead: false,
        ...content,
      }));
      created += (await this.model.insertMany(batch)).length;
    }
    return created;
  }

  async updateByAnnouncement(
    announcementId: string,
    content: Pick<INotification, 'title' | 'message'>
  ): Promise<void> {
    await this.model.updateMany({ announcementId }, { $set: content }).exec();
  }

  async deleteByAnnouncement(announcementId: string): Promise<void> {
    await this.model.deleteMany({ announcementId }).exec();
  }
}
