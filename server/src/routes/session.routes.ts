import { Router } from 'express';
import { Role } from '../constants';
import { SessionController } from '../controllers/SessionController';
import { container } from '../container';
import { authenticate, optionalAuthenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validateBody, validateParams } from '../middlewares/validate';
import { idParamSchema } from '../validators/instructor.validator';
import { sessionBodySchema } from '../validators/session.validator';

const controller = new SessionController(container.sessionService);
const instructorOnly = [authenticate, authorize(Role.INSTRUCTOR)];

export const sessionRouter = Router();

// public (signed-in users get a bit more, e.g. conflict flags on slots)
sessionRouter.get('/', optionalAuthenticate, controller.browse);
sessionRouter.get('/categories', controller.categories);

// personal picks for a student (before /:id)
sessionRouter.get('/recommended', authenticate, authorize(Role.STUDENT), controller.recommended);

// instructor's own sessions (declared before /:id)
sessionRouter.get('/mine', ...instructorOnly, controller.mine);
sessionRouter.post('/', ...instructorOnly, validateBody(sessionBodySchema), controller.create);

sessionRouter.get('/:id', optionalAuthenticate, validateParams(idParamSchema), controller.detail);
sessionRouter.get(
  '/:id/slots',
  optionalAuthenticate,
  validateParams(idParamSchema),
  controller.slots
);
sessionRouter.put(
  '/:id',
  ...instructorOnly,
  validateParams(idParamSchema),
  validateBody(sessionBodySchema),
  controller.update
);
sessionRouter.post(
  '/:id/archive',
  ...instructorOnly,
  validateParams(idParamSchema),
  controller.archive
);
sessionRouter.post(
  '/:id/restore',
  ...instructorOnly,
  validateParams(idParamSchema),
  controller.restore
);
