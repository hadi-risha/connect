import { Schema, model } from 'mongoose';
import { OtpPurpose } from '../constants';
import type { IOtp } from '../interfaces/otp.interface';

const otpSchema = new Schema<IOtp>({
  email: { type: String, required: true, lowercase: true },
  purpose: { type: String, enum: Object.values(OtpPurpose), required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
});

otpSchema.index({ email: 1, purpose: 1 }, { unique: true });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // mongo cleans up expired codes

export const OtpModel = model<IOtp>('Otp', otpSchema);
