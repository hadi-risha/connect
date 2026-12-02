import { EmailService } from './integrations/email.service';
import { GoogleOAuthService } from './integrations/google.service';
import { ImageKitService } from './integrations/imagekit.service';
import { UserService } from './services/UserService';
import { InstructorApplicationRepository } from './repositories/InstructorApplicationRepository';
import { InstructorProfileRepository } from './repositories/InstructorProfileRepository';
import { InstructorService } from './services/InstructorService';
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

const emailService = new EmailService();
const googleService = new GoogleOAuthService();
const imageKitService = new ImageKitService();

const authService = new AuthService(
  userRepository,
  otpRepository,
  refreshTokenRepository,
  emailService
);

const userService = new UserService(userRepository, refreshTokenRepository, imageKitService);

const instructorService = new InstructorService(
  userRepository,
  instructorApplicationRepository,
  instructorProfileRepository
);

export const container = {
  userRepository,
  authService,
  userService,
  instructorService,
  googleService,
};
