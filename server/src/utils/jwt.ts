import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { ApiError } from '../common/errors/ApiError';
import type { Role } from '../constants';
import type { AccessTokenPayload } from '../interfaces/auth.interface';

export const signAccessToken = (payload: AccessTokenPayload): string =>
  jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_ACCESS_EXPIRES as SignOptions['expiresIn'],
  });

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded === 'string' || !decoded.sub || !decoded.role) {
      throw new Error('bad payload');
    }
    return { sub: decoded.sub, role: decoded.role as Role };
  } catch {
    // 401 with this code tells the client to try the refresh token
    throw ApiError.unauthorized('Your session has expired', 'TOKEN_EXPIRED');
  }
};
