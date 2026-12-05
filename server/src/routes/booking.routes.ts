import { Router } from 'express';
import { Role } from '../constants';
import { BookingController } from '../controllers/BookingController';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { perUserLimit } from '../middlewares/userRateLimit';
import { authorize } from '../middlewares/authorize';
import { validateBody, validateParams } from '../middlewares/validate';
import { cancelBookingSchema, createBookingSchema } from '../validators/booking.validator';
import { idParamSchema } from '../validators/instructor.validator';

const controller = new BookingController(container.bookingService);

export const bookingRouter = Router();
bookingRouter.use(authenticate);

// student
bookingRouter.post(
  '/',
  authorize(Role.STUDENT),
  perUserLimit(20, 15),
  validateBody(createBookingSchema),
  controller.create
);
bookingRouter.get('/payment-config', authorize(Role.STUDENT), controller.paymentConfig);
bookingRouter.get('/mine', authorize(Role.STUDENT), controller.mine);

// instructor (declared before /:id)
bookingRouter.get('/instructor', authorize(Role.INSTRUCTOR), controller.instructorList);
bookingRouter.get('/instructor/earnings', authorize(Role.INSTRUCTOR), controller.earnings);
bookingRouter.get('/instructor/students', authorize(Role.INSTRUCTOR), controller.students);

// both sides (ownership is checked in the service)
bookingRouter.get('/:id', validateParams(idParamSchema), controller.detail);
bookingRouter.get('/:id/cancel-preview', validateParams(idParamSchema), controller.cancelPreview);
bookingRouter.post(
  '/:id/cancel',
  validateParams(idParamSchema),
  validateBody(cancelBookingSchema),
  controller.cancel
);
