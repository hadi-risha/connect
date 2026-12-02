import type { HydratedDocument } from 'mongoose';
import type { InstructorApplicationStatus } from '../../constants';
import type {
  ApplicationListItem,
  IInstructorApplication,
} from '../../interfaces/instructor.interface';
import type { PaginatedResult, PaginationQuery } from '../../interfaces/pagination.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IInstructorApplicationRepository extends IBaseRepository<IInstructorApplication> {
  findPendingByUser(userId: string): Promise<HydratedDocument<IInstructorApplication> | null>;
  findLatestByUser(userId: string): Promise<HydratedDocument<IInstructorApplication> | null>;
  /** Review list for the admin, with the applicant's name and email attached. */
  listWithApplicant(
    status: InstructorApplicationStatus | undefined,
    query: PaginationQuery
  ): Promise<PaginatedResult<ApplicationListItem>>;
}
