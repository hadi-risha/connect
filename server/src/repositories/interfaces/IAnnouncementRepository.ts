import type { HydratedDocument } from 'mongoose';
import type { NotificationAudience } from '../../constants';
import type { IAnnouncement } from '../../interfaces/notification.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IAnnouncementRepository extends IBaseRepository<IAnnouncement> {
  /** Announcements that have not expired yet, for these audiences. */
  findActive(audiences: NotificationAudience[]): Promise<HydratedDocument<IAnnouncement>[]>;
}
