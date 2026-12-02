import { Router } from 'express';
import { InstructorController } from '../controllers/InstructorController';
import { Role } from '../constants';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validateBody, validateParams } from '../middlewares/validate';
import { idParamSchema, instructorDetailsSchema } from '../validators/instructor.validator';

const controller = new InstructorController(container.instructorService);

export const instructorRouter = Router();
instructorRouter.use(authenticate);

// become an instructor
instructorRouter.post(
  '/applications',
  authorize(Role.STUDENT),
  validateBody(instructorDetailsSchema),
  controller.apply
);
instructorRouter.get('/applications/me', authorize(Role.STUDENT), controller.myApplication);

// own profile (declared before /:id so "me" is not read as an id)
instructorRouter.get('/me/profile', authorize(Role.INSTRUCTOR), controller.myProfile);
instructorRouter.put(
  '/me/profile',
  authorize(Role.INSTRUCTOR),
  validateBody(instructorDetailsSchema),
  controller.updateMyProfile
);

// view any instructor
instructorRouter.get('/:id', validateParams(idParamSchema), controller.publicProfile);
