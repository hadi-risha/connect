import type { Request, Response } from 'express';
import type { IAnnouncementService } from '../services/interfaces/IAnnouncementService';
import { listNotificationsQuerySchema } from '../validators/notification.validator';

/** Admin side of announcements. */
export class AnnouncementController {
  constructor(private readonly announcements: IAnnouncementService) {}

  create = async (req: Request, res: Response) => {
    const announcement = await this.announcements.create(req.user!.id, req.body);
    res.status(201).json({
      success: true,
      message: `Sent to ${announcement.recipientCount} users`,
      data: { announcement },
    });
  };

  list = async (req: Request, res: Response) => {
    const { page, limit } = listNotificationsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.announcements.list(page, limit) });
  };

  update = async (req: Request, res: Response) => {
    const announcement = await this.announcements.update(String(req.params.id), req.body);
    res.json({ success: true, message: 'Announcement updated', data: { announcement } });
  };

  remove = async (req: Request, res: Response) => {
    await this.announcements.remove(String(req.params.id));
    res.json({ success: true, message: 'Announcement deleted' });
  };
}
