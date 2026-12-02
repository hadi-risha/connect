import { Router } from 'express';
import { Role } from '../constants';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validateBody, validateParams } from '../middlewares/validate';
import { idParamSchema, rejectApplicationSchema } from '../validators/instructor.validator';
import { AnnouncementController } from '../controllers/AnnouncementController';
import {
  createAnnouncementSchema,
  updateAnnouncementSchema,
} from '../validators/notification.validator';
import { InstructorController } from '../controllers/InstructorController';
import { container } from '../container';

const instructorController = new InstructorController(container.instructorService);

const announcementController = new AnnouncementController(container.announcementService);

export const adminRouter = Router();

adminRouter.use(authenticate, authorize(Role.ADMIN));

adminRouter.get('/instructor-applications', instructorController.listApplications);
adminRouter.post(
  '/instructor-applications/:id/approve',
  validateParams(idParamSchema),
  instructorController.approve
);
adminRouter.post(
  '/instructor-applications/:id/reject',
  validateParams(idParamSchema),
  validateBody(rejectApplicationSchema),
  instructorController.reject
);

// announcements (maintenance notices and other messages to all, students or instructors)
adminRouter.get('/announcements', announcementController.list);
adminRouter.post(
  '/announcements',
  validateBody(createAnnouncementSchema),
  announcementController.create
);
adminRouter.put(
  '/announcements/:id',
  validateParams(idParamSchema),
  validateBody(updateAnnouncementSchema),
  announcementController.update
);
adminRouter.delete(
  '/announcements/:id',
  validateParams(idParamSchema),
  announcementController.remove
);
