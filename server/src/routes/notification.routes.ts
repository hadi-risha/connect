import { Router } from 'express';
import { NotificationController } from '../controllers/NotificationController';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { validateParams } from '../middlewares/validate';
import { idParamSchema } from '../validators/instructor.validator';

const controller = new NotificationController(
  container.notificationService,
  container.announcementService
);

export const notificationRouter = Router();
notificationRouter.use(authenticate);

notificationRouter.get('/', controller.list);
notificationRouter.get('/unread-count', controller.unreadCount);
notificationRouter.get('/announcements', controller.activeAnnouncements);
notificationRouter.post('/read-all', controller.markAllRead);
notificationRouter.post('/:id/read', validateParams(idParamSchema), controller.markRead);
notificationRouter.delete('/:id', validateParams(idParamSchema), controller.remove);
