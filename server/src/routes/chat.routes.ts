import { Router } from 'express';
import { Role } from '../constants';
import { ChatController } from '../controllers/ChatController';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { perUserLimit } from '../middlewares/userRateLimit';
import { authorize } from '../middlewares/authorize';
import { validateBody, validateParams } from '../middlewares/validate';
import {
  addMembersSchema,
  createGroupSchema,
  memberParamsSchema,
  memberRoleSchema,
  reportSchema,
  startDirectSchema,
  tokenParamSchema,
  updateGroupSchema,
} from '../validators/chat.validator';
import { idParamSchema } from '../validators/instructor.validator';

const controller = new ChatController(
  container.conversationService,
  container.messageService,
  container.chatReportService
);

export const chatRouter = Router();
chatRouter.use(authenticate, authorize(Role.STUDENT, Role.INSTRUCTOR));

const withId = validateParams(idParamSchema);

chatRouter.get('/conversations', controller.list);
chatRouter.get('/unread-count', controller.unreadCount);
chatRouter.get('/search', controller.search);

chatRouter.post('/conversations/direct', validateBody(startDirectSchema), controller.startDirect);
chatRouter.post('/conversations/group', validateBody(createGroupSchema), controller.createGroup);

chatRouter.get('/conversations/:id', withId, controller.detail);
chatRouter.put(
  '/conversations/:id',
  withId,
  validateBody(updateGroupSchema),
  controller.updateGroup
);
chatRouter.delete('/conversations/:id', withId, controller.clear);
chatRouter.get('/conversations/:id/messages', withId, controller.history);

chatRouter.post('/conversations/:id/block', withId, controller.block);
chatRouter.post('/conversations/:id/unblock', withId, controller.unblock);
chatRouter.post('/conversations/:id/leave', withId, controller.leave);

chatRouter.get('/conversations/:id/members', withId, controller.members);
chatRouter.post(
  '/conversations/:id/members',
  withId,
  validateBody(addMembersSchema),
  controller.addMembers
);
chatRouter.delete(
  '/conversations/:id/members/:userId',
  validateParams(memberParamsSchema),
  controller.removeMember
);
chatRouter.put(
  '/conversations/:id/members/:userId/role',
  validateParams(memberParamsSchema),
  validateBody(memberRoleSchema),
  controller.setMemberRole
);

chatRouter.post('/conversations/:id/invite/reset', withId, controller.resetInvite);
chatRouter.delete('/conversations/:id/invite', withId, controller.disableInvite);
chatRouter.get('/invites/:token', validateParams(tokenParamSchema), controller.previewInvite);
chatRouter.post('/invites/:token/join', validateParams(tokenParamSchema), controller.joinInvite);

chatRouter.post('/reports', perUserLimit(10, 60), validateBody(reportSchema), controller.report);
