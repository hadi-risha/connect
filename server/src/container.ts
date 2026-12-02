import { EmailService } from './integrations/email.service';
import { GoogleOAuthService } from './integrations/google.service';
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

const emailService = new EmailService();
const googleService = new GoogleOAuthService();

const authService = new AuthService(
  userRepository,
  otpRepository,
  refreshTokenRepository,
  emailService
);

export const container = {
  userRepository,
  authService,
  googleService,
};
