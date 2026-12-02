import type { HydratedDocument } from 'mongoose';
import type { IInstructorProfile, InstructorDetails } from '../interfaces/instructor.interface';
import { InstructorProfileModel } from '../models/InstructorProfile.model';
import { BaseRepository } from './BaseRepository';
import type { IInstructorProfileRepository } from './interfaces/IInstructorProfileRepository';

export class InstructorProfileRepository
  extends BaseRepository<IInstructorProfile>
  implements IInstructorProfileRepository
{
  constructor() {
    super(InstructorProfileModel);
  }

  findByUserId(userId: string): Promise<HydratedDocument<IInstructorProfile> | null> {
    return this.model.findOne({ userId }).exec();
  }

  async upsertByUserId(
    userId: string,
    details: InstructorDetails
  ): Promise<HydratedDocument<IInstructorProfile>> {
    return this.model
      .findOneAndUpdate(
        { userId },
        { $set: details },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      )
      .exec() as Promise<HydratedDocument<IInstructorProfile>>;
  }
}
