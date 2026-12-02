import { env } from '../config/env';
import { ApiError } from '../common/errors/ApiError';
import type { GoogleProfile } from '../interfaces/auth.interface';

export interface IGoogleOAuthService {
  buildAuthUrl(state: string): string;
  getProfileFromCode(code: string): Promise<GoogleProfile>;
}

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

/** Plain OAuth 2.0 authorization-code flow, no passport needed. */
export class GoogleOAuthService implements IGoogleOAuthService {
  buildAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: env.GOOGLE_CALLBACK_URL,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }

  async getProfileFromCode(code: string): Promise<GoogleProfile> {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.GOOGLE_CALLBACK_URL,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) throw ApiError.badRequest('Google sign-in failed', 'GOOGLE_FAILED');
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { authorization: `Bearer ${access_token}` },
    });
    if (!infoRes.ok) throw ApiError.badRequest('Google sign-in failed', 'GOOGLE_FAILED');
    const info = (await infoRes.json()) as GoogleUserInfo;

    return {
      sub: info.sub,
      email: info.email.toLowerCase(),
      emailVerified: info.email_verified,
      name: info.name ?? info.email.split('@')[0],
      picture: info.picture,
    };
  }
}
