import type { HydratedDocument } from 'mongoose';
import type { OtpPurpose } from '../../constants';
import type { IOtp } from '../../interfaces/otp.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IOtpRepository extends IBaseRepository<IOtp> {
  findByEmailAndPurpose(email: string, purpose: OtpPurpose): Promise<HydratedDocument<IOtp> | null>;
  /** Creates or replaces the code for this email + purpose. */
  upsert(email: string, purpose: OtpPurpose, codeHash: string, expiresAt: Date): Promise<void>;
  incrementAttempts(id: string): Promise<void>;
  remove(email: string, purpose: OtpPurpose): Promise<void>;
}
