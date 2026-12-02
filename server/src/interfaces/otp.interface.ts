import type { OtpPurpose } from '../constants';

export interface IOtp {
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  lastSentAt: Date;
  expiresAt: Date;
}
