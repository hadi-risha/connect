import type { Role } from '../constants';
import type { PublicUser } from './user.interface';

export interface AuthUser {
  id: string;
  role: Role;
}

export interface AccessTokenPayload {
  sub: string;
  role: Role;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string; // raw value, only ever sent as an httpOnly cookie
  user: PublicUser;
}

export interface SessionMeta {
  userAgent?: string;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
}
