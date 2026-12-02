import type { CookieOptions, Request, Response } from 'express';
import { env, isProd } from '../config/env';
import { logger } from '../common/utils/logger';
import { ApiError } from '../common/errors/ApiError';
import { StatusCodes } from '../constants';
import type { IGoogleOAuthService } from '../integrations/google.service';
import type { AuthSession } from '../interfaces/auth.interface';
import type { IAuthService } from '../services/interfaces/IAuthService';
import { randomToken, safeEqual } from '../utils/crypto';

const REFRESH_COOKIE = 'refresh_token';
const OAUTH_STATE_COOKIE = 'oauth_state';

// Client (Vercel) and API (Render) are on different sites in production,
// so the cookie must be SameSite=None + Secure there.
const baseCookie: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'lax',
  path: '/api/auth',
};

const meta = (req: Request) => ({ userAgent: req.headers['user-agent'] });

export class AuthController {
  constructor(
    private readonly auth: IAuthService,
    private readonly google: IGoogleOAuthService
  ) {}

  signup = async (req: Request, res: Response) => {
    await this.auth.signup(req.body);
    res
      .status(StatusCodes.CREATED)
      .json({ success: true, message: 'We have emailed you a verification code' });
  };

  verifyOtp = async (req: Request, res: Response) => {
    const session = await this.auth.verifySignupOtp(req.body, meta(req));
    this.sendSession(res, session, 'Email verified, welcome to Connect');
  };

  resendOtp = async (req: Request, res: Response) => {
    await this.auth.resendSignupOtp(req.body.email);
    res.json({ success: true, message: 'If this email needs verifying, a new code is on its way' });
  };

  login = async (req: Request, res: Response) => {
    const session = await this.auth.login(req.body, meta(req));
    this.sendSession(res, session, 'Welcome back');
  };

  refresh = async (req: Request, res: Response) => {
    const raw = req.cookies?.[REFRESH_COOKIE];
    if (!raw) throw ApiError.unauthorized('Please sign in', 'NO_REFRESH_TOKEN');
    try {
      this.sendSession(res, await this.auth.refresh(raw, meta(req)));
    } catch (err) {
      res.clearCookie(REFRESH_COOKIE, baseCookie);
      throw err;
    }
  };

  logout = async (req: Request, res: Response) => {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, baseCookie);
    res.json({ success: true, message: 'You have been signed out' });
  };

  forgotPassword = async (req: Request, res: Response) => {
    await this.auth.forgotPassword(req.body.email);
    res.json({ success: true, message: 'If the email is registered, a reset code is on its way' });
  };

  resetPassword = async (req: Request, res: Response) => {
    await this.auth.resetPassword(req.body);
    res.json({ success: true, message: 'Password updated. You can sign in now' });
  };

  me = async (req: Request, res: Response) => {
    const user = await this.auth.getCurrentUser(req.user!.id);
    res.json({ success: true, data: { user } });
  };

  googleStart = (_req: Request, res: Response) => {
    const state = randomToken(16);
    res.cookie(OAUTH_STATE_COOKIE, state, {
      ...baseCookie,
      path: '/api/auth',
      maxAge: 10 * 60 * 1000,
    });
    res.redirect(this.google.buildAuthUrl(state));
  };

  googleCallback = async (req: Request, res: Response) => {
    const fail = (reason: string) =>
      res.redirect(`${env.CLIENT_URL}/login?error=${encodeURIComponent(reason)}`);

    const { code, state } = req.query;
    const savedState = req.cookies?.[OAUTH_STATE_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE, baseCookie);

    if (
      typeof code !== 'string' ||
      typeof state !== 'string' ||
      !savedState ||
      !safeEqual(state, savedState)
    ) {
      return fail('google_failed');
    }

    try {
      const profile = await this.google.getProfileFromCode(code);
      const session = await this.auth.loginWithGoogle(profile, meta(req));
      res.cookie(REFRESH_COOKIE, session.refreshToken, this.refreshCookie());
      // The client lands here and calls /auth/refresh to get its access token.
      res.redirect(`${env.CLIENT_URL}/auth/callback`);
    } catch (err) {
      if (err instanceof ApiError && err.code) return fail(err.code.toLowerCase());
      logger.error(err);
      return fail('google_failed');
    }
  };

  private refreshCookie(): CookieOptions {
    return { ...baseCookie, maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000 };
  }

  private sendSession(res: Response, session: AuthSession, message?: string) {
    res.cookie(REFRESH_COOKIE, session.refreshToken, this.refreshCookie());
    res.json({
      success: true,
      message,
      data: { accessToken: session.accessToken, user: session.user },
    });
  }
}
