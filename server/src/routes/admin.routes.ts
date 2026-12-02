import { Router } from 'express';
import { Role } from '../constants';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validateBody, validateParams } from '../middlewares/validate';
import { idParamSchema, rejectApplicationSchema } from '../validators/instructor.validator';
import { InstructorController } from '../controllers/InstructorController';
import { container } from '../container';

const instructorController = new InstructorController(container.instructorService);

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
