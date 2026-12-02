import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { validateBody } from '../middlewares/validate';
import { changePasswordSchema, updateProfileSchema } from '../validators/user.validator';

const controller = new UserController(container.userService);

export const userRouter = Router();

userRouter.use(authenticate);

userRouter.patch('/me', validateBody(updateProfileSchema), controller.updateProfile);
userRouter.post(
  '/me/change-password',
  validateBody(changePasswordSchema),
  controller.changePassword
);
userRouter.get('/me/upload-auth', controller.uploadAuth);
