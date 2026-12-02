import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AuthController } from '../controllers/AuthController';
import { container } from '../container';
import { authenticate } from '../middlewares/authenticate';
import { validateBody } from '../middlewares/validate';
import {
  emailOnlySchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyOtpSchema,
} from '../validators/auth.validator';

const controller = new AuthController(container.authService, container.googleService);

// Tighter limit on the endpoints that can be brute-forced or used to spam emails.
const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  message: {
    success: false,
    message: 'Too many attempts, please try again later',
    code: 'RATE_LIMITED',
  },
});

export const authRouter = Router();

authRouter.post('/signup', strictLimiter, validateBody(signupSchema), controller.signup);
authRouter.post('/verify-otp', strictLimiter, validateBody(verifyOtpSchema), controller.verifyOtp);
authRouter.post('/resend-otp', strictLimiter, validateBody(emailOnlySchema), controller.resendOtp);
authRouter.post('/login', strictLimiter, validateBody(loginSchema), controller.login);
authRouter.post('/refresh', controller.refresh);
authRouter.post('/logout', controller.logout);
authRouter.post(
  '/forgot-password',
  strictLimiter,
  validateBody(emailOnlySchema),
  controller.forgotPassword
);
authRouter.post(
  '/reset-password',
  strictLimiter,
  validateBody(resetPasswordSchema),
  controller.resetPassword
);
authRouter.get('/me', authenticate, controller.me);

authRouter.get('/google', controller.googleStart);
authRouter.get('/google/callback', controller.googleCallback);
