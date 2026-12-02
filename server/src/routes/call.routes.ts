import { Router } from 'express';
import { Role } from '../constants';
import { CallController } from '../controllers/CallController';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';

const controller = new CallController(container.callService);

export const callRouter = Router();
callRouter.use(authenticate, authorize(Role.STUDENT, Role.INSTRUCTOR));

callRouter.get('/join-info', controller.joinInfo);
