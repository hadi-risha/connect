import { Router } from 'express';
import { aiRouter } from './ai.routes';
import { authRouter } from './auth.routes';
import { adminRouter } from './admin.routes';
import { bookingRouter } from './booking.routes';
import { callRouter } from './call.routes';
import { chatRouter } from './chat.routes';
import { instructorRouter } from './instructor.routes';
import { notificationRouter } from './notification.routes';
import { sessionRouter } from './session.routes';
import { userRouter } from './user.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', uptime: process.uptime() } });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/instructors', instructorRouter);
apiRouter.use('/sessions', sessionRouter);
apiRouter.use('/bookings', bookingRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/chat', chatRouter);
apiRouter.use('/calls', callRouter);
apiRouter.use('/ai', aiRouter);
apiRouter.use('/admin', adminRouter);
