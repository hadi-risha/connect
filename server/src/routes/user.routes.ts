import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { perUserLimit } from '../middlewares/userRateLimit';
import { validateBody } from '../middlewares/validate';
import {
  changePasswordSchema,
  switchRoleSchema,
  updateProfileSchema,
} from '../validators/user.validator';

const controller = new UserController(container.userService);

export const userRouter = Router();

userRouter.use(authenticate);

userRouter.patch('/me', validateBody(updateProfileSchema), controller.updateProfile);
userRouter.post(
  '/me/change-password',
  perUserLimit(10, 15),
  validateBody(changePasswordSchema),
  controller.changePassword
);
userRouter.post('/me/switch-role', validateBody(switchRoleSchema), controller.switchRole);
userRouter.get('/me/upload-auth', perUserLimit(40, 15), controller.uploadAuth);
