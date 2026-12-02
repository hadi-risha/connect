import type { Request, Response } from 'express';
import type { IAnnouncementService } from '../services/interfaces/IAnnouncementService';
import type { INotificationService } from '../services/interfaces/INotificationService';
import { listNotificationsQuerySchema } from '../validators/notification.validator';

export class NotificationController {
  constructor(
    private readonly notifications: INotificationService,
    private readonly announcements: IAnnouncementService
  ) {}

  list = async (req: Request, res: Response) => {
    const { page, limit, unread } = listNotificationsQuerySchema.parse(req.query);
    const result = await this.notifications.list(req.user!.id, { page, limit, unreadOnly: unread });
    res.json({ success: true, data: result });
  };

  unreadCount = async (req: Request, res: Response) => {
    const count = await this.notifications.unreadCount(req.user!.id);
    res.json({ success: true, data: { count } });
  };

  markRead = async (req: Request, res: Response) => {
    await this.notifications.markRead(req.user!.id, String(req.params.id));
    res.json({ success: true });
  };

  markAllRead = async (req: Request, res: Response) => {
    const updated = await this.notifications.markAllRead(req.user!.id);
    res.json({ success: true, message: 'All caught up', data: { updated } });
  };

  remove = async (req: Request, res: Response) => {
    await this.notifications.remove(req.user!.id, String(req.params.id));
    res.json({ success: true, message: 'Notification removed' });
  };

  activeAnnouncements = async (req: Request, res: Response) => {
    const announcements = await this.announcements.activeFor(req.user!.role);
    res.json({ success: true, data: { announcements } });
  };
}
