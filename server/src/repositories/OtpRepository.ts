import type { HydratedDocument } from 'mongoose';
import type { OtpPurpose } from '../constants';
import type { IOtp } from '../interfaces/otp.interface';
import { OtpModel } from '../models/Otp.model';
import { BaseRepository } from './BaseRepository';
import type { IOtpRepository } from './interfaces/IOtpRepository';

export class OtpRepository extends BaseRepository<IOtp> implements IOtpRepository {
  constructor() {
    super(OtpModel);
  }

  findByEmailAndPurpose(
    email: string,
    purpose: OtpPurpose
  ): Promise<HydratedDocument<IOtp> | null> {
    return this.model.findOne({ email: email.toLowerCase(), purpose }).exec();
  }

  async upsert(email: string, purpose: OtpPurpose, codeHash: string, expiresAt: Date) {
    await this.model
      .updateOne(
        { email: email.toLowerCase(), purpose },
        { $set: { codeHash, expiresAt, attempts: 0, lastSentAt: new Date() } },
        { upsert: true }
      )
      .exec();
  }

  async incrementAttempts(id: string) {
    await this.model.updateOne({ _id: id }, { $inc: { attempts: 1 } }).exec();
  }

  async remove(email: string, purpose: OtpPurpose) {
    await this.model.deleteOne({ email: email.toLowerCase(), purpose }).exec();
  }
}
