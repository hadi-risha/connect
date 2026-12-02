import type { AuthSession, GoogleProfile, SessionMeta } from '../../interfaces/auth.interface';
import type { PublicUser } from '../../interfaces/user.interface';
import type {
  LoginDto,
  ResetPasswordDto,
  SignupDto,
  VerifyOtpDto,
} from '../../validators/auth.validator';

export interface IAuthService {
  signup(dto: SignupDto): Promise<void>;
  verifySignupOtp(dto: VerifyOtpDto, meta: SessionMeta): Promise<AuthSession>;
  resendSignupOtp(email: string): Promise<void>;
  login(dto: LoginDto, meta: SessionMeta): Promise<AuthSession>;
  loginWithGoogle(profile: GoogleProfile, meta: SessionMeta): Promise<AuthSession>;
  refresh(rawRefreshToken: string, meta: SessionMeta): Promise<AuthSession>;
  logout(rawRefreshToken?: string): Promise<void>;
  forgotPassword(email: string): Promise<void>;
  resetPassword(dto: ResetPasswordDto): Promise<void>;
  getCurrentUser(userId: string): Promise<PublicUser>;
}
