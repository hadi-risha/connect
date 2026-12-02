import { Types } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { NotificationAudience, NotificationType, Role } from '../constants';
import type { IRealtimeGateway } from '../integrations/realtime.gateway';
import type { IAnnouncement } from '../interfaces/notification.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type { IAnnouncementRepository } from '../repositories/interfaces/IAnnouncementRepository';
import type { INotificationRepository } from '../repositories/interfaces/INotificationRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import type {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from '../validators/notification.validator';
import type { IAnnouncementService } from './interfaces/IAnnouncementService';

const ROLES_FOR: Record<NotificationAudience, Role[]> = {
  [NotificationAudience.ALL]: [Role.STUDENT, Role.INSTRUCTOR],
  [NotificationAudience.STUDENTS]: [Role.STUDENT],
  [NotificationAudience.INSTRUCTORS]: [Role.INSTRUCTOR],
};

export class AnnouncementService implements IAnnouncementService {
  constructor(
    private readonly announcements: IAnnouncementRepository,
    private readonly notifications: INotificationRepository,
    private readonly users: IUserRepository,
    private readonly realtime: IRealtimeGateway
  ) {}

  async create(adminId: string, dto: CreateAnnouncementDto): Promise<IAnnouncement> {
    const announcement = await this.announcements.create({
      ...dto,
      createdBy: new Types.ObjectId(adminId),
      recipientCount: 0,
    });

    const recipients = await this.users.findActiveIdsByRoles(ROLES_FOR[dto.audience]);
    const sent = await this.notifications.insertForAnnouncement(recipients, announcement.id, {
      type: NotificationType.SYSTEM_ANNOUNCEMENT,
      title: dto.title,
      message: dto.message,
    });

    this.realtime.emitToUsers(recipients, 'notification:new', {
      type: NotificationType.SYSTEM_ANNOUNCEMENT,
      title: dto.title,
      message: dto.message,
    });

    announcement.recipientCount = sent;
    await announcement.save();
    return announcement;
  }

  list(page: number, limit: number): Promise<PaginatedResult<IAnnouncement>> {
    return this.announcements.findPaginated({}, { page, limit });
  }

  async update(id: string, dto: UpdateAnnouncementDto): Promise<IAnnouncement> {
    const { expiresAt, ...rest } = dto;
    const announcement = await this.announcements.updateById(id, {
      ...rest,
      ...(expiresAt === null ? { $unset: { expiresAt: 1 } } : {}),
      ...(expiresAt instanceof Date ? { expiresAt } : {}),
    });
    if (!announcement) throw ApiError.notFound('Announcement not found');

    // people who already received it should see the corrected text too
    if (dto.title !== undefined || dto.message !== undefined) {
      await this.notifications.updateByAnnouncement(id, {
        title: announcement.title,
        message: announcement.message,
      });
    }
    return announcement;
  }

  async remove(id: string): Promise<void> {
    if (!(await this.announcements.deleteById(id))) {
      throw ApiError.notFound('Announcement not found');
    }
    await this.notifications.deleteByAnnouncement(id);
  }

  activeFor(role: Role): Promise<IAnnouncement[]> {
    const audiences =
      role === Role.ADMIN
        ? Object.values(NotificationAudience)
        : [
            NotificationAudience.ALL,
            role === Role.INSTRUCTOR
              ? NotificationAudience.INSTRUCTORS
              : NotificationAudience.STUDENTS,
          ];
    return this.announcements.findActive(audiences);
  }
}
