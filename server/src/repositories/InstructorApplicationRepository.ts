import type { HydratedDocument, QueryFilter } from 'mongoose';
import { InstructorApplicationStatus } from '../constants';
import type {
  ApplicationListItem,
  IInstructorApplication,
} from '../interfaces/instructor.interface';
import type { PaginatedResult, PaginationQuery } from '../interfaces/pagination.interface';
import { InstructorApplicationModel } from '../models/InstructorApplication.model';
import { BaseRepository } from './BaseRepository';
import type { IInstructorApplicationRepository } from './interfaces/IInstructorApplicationRepository';

type PopulatedApplicant = { _id: string; name: string; email: string; avatarUrl?: string };

export class InstructorApplicationRepository
  extends BaseRepository<IInstructorApplication>
  implements IInstructorApplicationRepository
{
  constructor() {
    super(InstructorApplicationModel);
  }

  findPendingByUser(userId: string): Promise<HydratedDocument<IInstructorApplication> | null> {
    return this.model.findOne({ userId, status: InstructorApplicationStatus.PENDING }).exec();
  }

  findLatestByUser(userId: string): Promise<HydratedDocument<IInstructorApplication> | null> {
    return this.model.findOne({ userId }).sort('-createdAt').exec();
  }

  async listWithApplicant(
    status: InstructorApplicationStatus | undefined,
    { page = 1, limit = 10, sort = '-createdAt' }: PaginationQuery
  ): Promise<PaginatedResult<ApplicationListItem>> {
    const filter: QueryFilter<IInstructorApplication> = status ? { status } : {};
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));

    const [rows, total] = await Promise.all([
      this.model
        .find(filter)
        .sort(sort)
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .populate<{ userId: PopulatedApplicant }>('userId', 'name email avatarUrl')
        .lean()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    const items = rows.map(({ userId, ...rest }) => ({
      ...rest,
      _id: String(rest._id),
      applicant: { ...userId, _id: String(userId._id) },
    })) as ApplicationListItem[];

    return {
      items,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    };
  }
}
