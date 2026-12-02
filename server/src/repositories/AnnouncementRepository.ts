import type { HydratedDocument } from 'mongoose';
import type { NotificationAudience } from '../constants';
import type { IAnnouncement } from '../interfaces/notification.interface';
import { AnnouncementModel } from '../models/Announcement.model';
import { BaseRepository } from './BaseRepository';
import type { IAnnouncementRepository } from './interfaces/IAnnouncementRepository';

export class AnnouncementRepository
  extends BaseRepository<IAnnouncement>
  implements IAnnouncementRepository
{
  constructor() {
    super(AnnouncementModel);
  }

  findActive(audiences: NotificationAudience[]): Promise<HydratedDocument<IAnnouncement>[]> {
    return this.model
      .find({
        audience: { $in: audiences },
        $or: [
          { expiresAt: { $exists: false } },
          { expiresAt: null },
          { expiresAt: { $gt: new Date() } },
        ],
      })
      .sort('-createdAt')
      .exec();
  }
}
