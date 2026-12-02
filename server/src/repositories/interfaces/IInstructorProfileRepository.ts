import type { HydratedDocument } from 'mongoose';
import type { IInstructorProfile, InstructorDetails } from '../../interfaces/instructor.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IInstructorProfileRepository extends IBaseRepository<IInstructorProfile> {
  findByUserId(userId: string): Promise<HydratedDocument<IInstructorProfile> | null>;
  upsertByUserId(
    userId: string,
    details: InstructorDetails
  ): Promise<HydratedDocument<IInstructorProfile>>;
}
