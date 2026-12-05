import { Router } from 'express';
import { Role } from '../constants';
import { AiController } from '../controllers/AiController';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { perUserLimit } from '../middlewares/userRateLimit';
import { authorize } from '../middlewares/authorize';
import { validateBody, validateParams } from '../middlewares/validate';
import { idParamSchema } from '../validators/instructor.validator';
import {
  aiMessageParamsSchema,
  rateAnswerSchema,
  sendAiMessageSchema,
} from '../validators/ai.validator';

const controller = new AiController(container.aiService);

export const aiRouter = Router();
aiRouter.use(authenticate, authorize(Role.STUDENT, Role.INSTRUCTOR));

aiRouter.post('/messages', perUserLimit(20, 10), validateBody(sendAiMessageSchema), controller.ask);
aiRouter.get('/chats', controller.list);
aiRouter.get('/chats/:id', validateParams(idParamSchema), controller.detail);
aiRouter.delete('/chats/:id', validateParams(idParamSchema), controller.remove);
aiRouter.post(
  '/chats/:id/messages/:messageId/rating',
  validateParams(aiMessageParamsSchema),
  validateBody(rateAnswerSchema),
  controller.rate
);
