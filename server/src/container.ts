import { EmailService } from './integrations/email.service';
import { GoogleOAuthService } from './integrations/google.service';
import { ImageKitService } from './integrations/imagekit.service';
import { UserService } from './services/UserService';
import { InstructorApplicationRepository } from './repositories/InstructorApplicationRepository';
import { InstructorProfileRepository } from './repositories/InstructorProfileRepository';
import { InstructorService } from './services/InstructorService';
import { BookingRepository } from './repositories/BookingRepository';
import { SessionRepository } from './repositories/SessionRepository';
import { SessionService } from './services/SessionService';
import { SlotService } from './services/SlotService';
import { StripePaymentService } from './integrations/payment.service';
import { BookingService } from './services/BookingService';
import { LockRepository } from './repositories/LockRepository';
import { OtpRepository } from './repositories/OtpRepository';
import { RefreshTokenRepository } from './repositories/RefreshTokenRepository';
import { UserRepository } from './repositories/UserRepository';
import { AuthService } from './services/AuthService';

/**
 * Composition root: the one place where concrete classes are wired together.
 * Everything else depends on interfaces.
 */
const userRepository = new UserRepository();
const otpRepository = new OtpRepository();
const refreshTokenRepository = new RefreshTokenRepository();

const instructorApplicationRepository = new InstructorApplicationRepository();
const instructorProfileRepository = new InstructorProfileRepository();

const sessionRepository = new SessionRepository();
const bookingRepository = new BookingRepository();
const lockRepository = new LockRepository();

const emailService = new EmailService();
const googleService = new GoogleOAuthService();
const imageKitService = new ImageKitService();
const paymentService = new StripePaymentService();

const authService = new AuthService(
  userRepository,
  otpRepository,
  refreshTokenRepository,
  emailService
);

const userService = new UserService(
  userRepository,
  refreshTokenRepository,
  imageKitService,
  bookingRepository
);

const instructorService = new InstructorService(
  userRepository,
  instructorApplicationRepository,
  instructorProfileRepository
);

const slotService = new SlotService(bookingRepository);
const sessionService = new SessionService(sessionRepository, bookingRepository, slotService);

const bookingService = new BookingService(
  bookingRepository,
  sessionRepository,
  userRepository,
  slotService,
  paymentService,
  lockRepository
);

export const container = {
  userRepository,
  authService,
  userService,
  instructorService,
  sessionService,
  slotService,
  paymentService,
  bookingService,
  bookingRepository,
  sessionRepository,
  googleService,
};
