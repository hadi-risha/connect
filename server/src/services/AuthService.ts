import type { HydratedDocument } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { env } from '../config/env';
import { AuthProvider, OtpPurpose, Role, StatusCodes } from '../constants';
import type { IEmailService } from '../integrations/email.service';
import type { AuthSession, GoogleProfile, SessionMeta } from '../interfaces/auth.interface';
import type { IUser, PublicUser } from '../interfaces/user.interface';
import type { IOtpRepository } from '../repositories/interfaces/IOtpRepository';
import type { IRefreshTokenRepository } from '../repositories/interfaces/IRefreshTokenRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import { generateOtp, randomToken, safeEqual, sha256 } from '../utils/crypto';
import { signAccessToken } from '../utils/jwt';
import { comparePassword, hashPassword } from '../utils/password';
import type {
  LoginDto,
  ResetPasswordDto,
  SignupDto,
  VerifyOtpDto,
} from '../validators/auth.validator';
import type { IAuthService } from './interfaces/IAuthService';

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

type UserDoc = HydratedDocument<IUser>;

export class AuthService implements IAuthService {
  constructor(
    private readonly users: IUserRepository,
    private readonly otps: IOtpRepository,
    private readonly refreshTokens: IRefreshTokenRepository,
    private readonly email: IEmailService
  ) {}

  async signup(dto: SignupDto): Promise<void> {
    const existing = await this.users.findByEmail(dto.email);

    if (existing?.isVerified) {
      if (existing.providers.includes(AuthProvider.LOCAL)) {
        throw ApiError.conflict('An account with this email already exists', 'EMAIL_EXISTS');
      }
      // Google-only account: do not create a second one, point the user to the right path.
      throw ApiError.conflict(
        'This email is registered with Google. Sign in with Google, or use "Forgot password" to add a password to the same account.',
        'USE_GOOGLE_OR_RESET'
      );
    }

    const password = await hashPassword(dto.password);

    if (existing) {
      // Unverified earlier attempt: refresh the details and send a new code.
      existing.name = dto.name;
      existing.password = password;
      if (dto.timezone) existing.timezone = dto.timezone;
      await existing.save();
    } else {
      await this.users.create({
        name: dto.name,
        email: dto.email,
        password,
        role: Role.STUDENT,
        providers: [AuthProvider.LOCAL],
        isVerified: false,
        isBlocked: false,
        timezone: dto.timezone ?? 'UTC',
      });
    }

    await this.sendOtp(dto.email, dto.name, OtpPurpose.SIGNUP);
  }

  async verifySignupOtp(dto: VerifyOtpDto, meta: SessionMeta): Promise<AuthSession> {
    const user = await this.users.findByEmail(dto.email);
    if (!user) throw ApiError.badRequest('Invalid or expired code', 'OTP_INVALID');

    await this.checkOtp(dto.email, OtpPurpose.SIGNUP, dto.code);

    user.isVerified = true;
    await user.save();
    return this.startSession(user, meta);
  }

  async resendSignupOtp(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    // Same response whether or not the account exists, so emails cannot be probed.
    if (!user || user.isVerified) return;
    await this.sendOtp(user.email, user.name, OtpPurpose.SIGNUP);
  }

  async login(dto: LoginDto, meta: SessionMeta): Promise<AuthSession> {
    const user = await this.users.findByEmailWithPassword(dto.email);

    if (user && !user.password) {
      throw ApiError.badRequest(
        'This account uses Google sign-in. Continue with Google, or use "Forgot password" to set a password.',
        'USE_GOOGLE_OR_RESET'
      );
    }

    const valid = user?.password ? await comparePassword(dto.password, user.password) : false;
    if (!user || !valid)
      throw ApiError.unauthorized('Incorrect email or password', 'INVALID_CREDENTIALS');

    this.assertNotBlocked(user);

    if (!user.isVerified) {
      await this.sendOtp(user.email, user.name, OtpPurpose.SIGNUP).catch(() => undefined);
      throw new ApiError(
        StatusCodes.FORBIDDEN,
        'Please verify your email. We have sent you a new code.',
        'EMAIL_NOT_VERIFIED'
      );
    }

    return this.startSession(user, meta);
  }

  async loginWithGoogle(profile: GoogleProfile, meta: SessionMeta): Promise<AuthSession> {
    if (!profile.emailVerified) {
      throw ApiError.badRequest('Your Google email is not verified', 'GOOGLE_EMAIL_UNVERIFIED');
    }

    let user =
      (await this.users.findByGoogleId(profile.sub)) ??
      (await this.users.findByEmail(profile.email));

    if (user) {
      this.assertNotBlocked(user);
      // Existing account (manual or Google): link Google to it. Google has verified the email.
      if (!user.providers.includes(AuthProvider.GOOGLE)) user.providers.push(AuthProvider.GOOGLE);
      user.googleId = profile.sub;
      user.isVerified = true;
      if (!user.avatarUrl && profile.picture) user.avatarUrl = profile.picture;
      await user.save();
    } else {
      user = await this.users.create({
        name: profile.name,
        email: profile.email,
        role: Role.STUDENT,
        providers: [AuthProvider.GOOGLE],
        googleId: profile.sub,
        avatarUrl: profile.picture,
        isVerified: true,
        isBlocked: false,
        timezone: 'UTC',
      });
    }

    return this.startSession(user, meta);
  }

  async refresh(rawRefreshToken: string, meta: SessionMeta): Promise<AuthSession> {
    const hash = sha256(rawRefreshToken);
    const stored = await this.refreshTokens.findByHash(hash);
    if (!stored || stored.expiresAt < new Date()) {
      throw ApiError.unauthorized('Please sign in again', 'REFRESH_INVALID');
    }

    // Rotation: each refresh token works once.
    await this.refreshTokens.deleteByHash(hash);

    const user = await this.users.findById(stored.userId.toString());
    if (!user) throw ApiError.unauthorized('Please sign in again', 'REFRESH_INVALID');
    this.assertNotBlocked(user);

    return this.startSession(user, meta, false);
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (rawRefreshToken) await this.refreshTokens.deleteByHash(sha256(rawRefreshToken));
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    // Always succeed from the caller's point of view.
    if (!user || !user.isVerified || user.isBlocked) return;
    await this.sendOtp(user.email, user.name, OtpPurpose.RESET_PASSWORD);
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const user = await this.users.findByEmail(dto.email);
    if (!user) throw ApiError.badRequest('Invalid or expired code', 'OTP_INVALID');

    await this.checkOtp(dto.email, OtpPurpose.RESET_PASSWORD, dto.code);

    user.password = await hashPassword(dto.newPassword);
    // A Google-only user who resets gets a password on the same account.
    if (!user.providers.includes(AuthProvider.LOCAL)) user.providers.push(AuthProvider.LOCAL);
    await user.save();

    await this.refreshTokens.deleteAllForUser(user.id);
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw ApiError.unauthorized('Please sign in again', 'USER_NOT_FOUND');
    this.assertNotBlocked(user);
    return this.toPublicUser(user);
  }

  // ---- helpers ----

  private assertNotBlocked(user: UserDoc) {
    if (user.isBlocked) {
      throw new ApiError(
        StatusCodes.FORBIDDEN,
        'Your account has been blocked. Please contact support.',
        'ACCOUNT_BLOCKED'
      );
    }
  }

  private async sendOtp(email: string, name: string, purpose: OtpPurpose): Promise<void> {
    const current = await this.otps.findByEmailAndPurpose(email, purpose);
    if (current && Date.now() - current.lastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      throw new ApiError(
        StatusCodes.TOO_MANY_REQUESTS,
        'Please wait a minute before asking for another code',
        'OTP_COOLDOWN'
      );
    }

    const code = generateOtp();
    await this.otps.upsert(email, purpose, sha256(code), new Date(Date.now() + OTP_TTL_MS));
    await this.email.sendOtp(email, name, code, purpose);
  }

  private async checkOtp(email: string, purpose: OtpPurpose, code: string): Promise<void> {
    const otp = await this.otps.findByEmailAndPurpose(email, purpose);
    if (!otp || otp.expiresAt < new Date()) {
      throw ApiError.badRequest('This code has expired. Please request a new one.', 'OTP_EXPIRED');
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new ApiError(
        StatusCodes.TOO_MANY_REQUESTS,
        'Too many wrong attempts. Please request a new code.',
        'OTP_LOCKED'
      );
    }
    if (!safeEqual(otp.codeHash, sha256(code))) {
      await this.otps.incrementAttempts(otp.id);
      throw ApiError.badRequest('That code is not correct', 'OTP_INVALID');
    }
    await this.otps.remove(email, purpose);
  }

  private async startSession(
    user: UserDoc,
    meta: SessionMeta,
    touchLogin = true
  ): Promise<AuthSession> {
    if (touchLogin) {
      user.lastLoginAt = new Date();
      await user.save();
    }

    const refreshToken = randomToken();
    await this.refreshTokens.create({
      userId: user._id,
      tokenHash: sha256(refreshToken),
      userAgent: meta.userAgent,
      expiresAt: new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * DAY_MS),
    });

    return {
      accessToken: signAccessToken({ sub: user.id, role: user.role }),
      refreshToken,
      user: this.toPublicUser(user),
    };
  }

  private toPublicUser(user: UserDoc): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      isVerified: user.isVerified,
      timezone: user.timezone,
      providers: user.providers,
    };
  }
}
