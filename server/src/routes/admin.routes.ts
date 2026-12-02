import { Router } from 'express';
import { Role } from '../constants';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validateBody, validateParams } from '../middlewares/validate';
import { idParamSchema, rejectApplicationSchema } from '../validators/instructor.validator';
import { AiController } from '../controllers/AiController';
import { AdminController } from '../controllers/AdminController';
import { blockUserSchema, resolveReportSchema } from '../validators/admin.validator';
import { AnnouncementController } from '../controllers/AnnouncementController';
import {
  createAnnouncementSchema,
  updateAnnouncementSchema,
} from '../validators/notification.validator';
import { InstructorController } from '../controllers/InstructorController';
import { container } from '../container';

const instructorController = new InstructorController(container.instructorService);

const announcementController = new AnnouncementController(container.announcementService);

const adminController = new AdminController(
  container.dashboardService,
  container.adminUserService,
  container.moderationService
);

const aiController = new AiController(container.aiService);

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

// dashboard
adminRouter.get('/dashboard', adminController.dashboardData);

// user management
adminRouter.get('/users', adminController.listUsers);
adminRouter.get('/users/:id', validateParams(idParamSchema), adminController.userDetail);
adminRouter.get(
  '/users/:id/block-preview',
  validateParams(idParamSchema),
  adminController.blockPreview
);
adminRouter.post(
  '/users/:id/block',
  validateParams(idParamSchema),
  validateBody(blockUserSchema),
  adminController.block
);
adminRouter.post('/users/:id/unblock', validateParams(idParamSchema), adminController.unblock);

// reported chats
adminRouter.get('/chat/reports', adminController.listReports);
adminRouter.get('/chat/reports/:id', validateParams(idParamSchema), adminController.reportContext);
adminRouter.post(
  '/chat/reports/:id/resolve',
  validateParams(idParamSchema),
  validateBody(resolveReportSchema),
  adminController.resolveReport
);

// ratings people gave to the support assistant's answers
adminRouter.get('/ai-ratings', aiController.adminRatings);
