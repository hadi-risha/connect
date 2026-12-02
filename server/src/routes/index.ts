import { Router } from 'express';
import { authRouter } from './auth.routes';
import { adminRouter } from './admin.routes';
import { instructorRouter } from './instructor.routes';
import { userRouter } from './user.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', uptime: process.uptime() } });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/instructors', instructorRouter);
apiRouter.use('/admin', adminRouter);
