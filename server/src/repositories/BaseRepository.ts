import type { HydratedDocument, Model, QueryFilter, UpdateQuery } from 'mongoose';
import type { PaginatedResult, PaginationQuery } from '../interfaces/pagination.interface';
import type { IBaseRepository } from './interfaces/IBaseRepository';

const MAX_PAGE_SIZE = 50;

export abstract class BaseRepository<T> implements IBaseRepository<T> {
  constructor(protected readonly model: Model<T>) {}

  create(data: Partial<T>): Promise<HydratedDocument<T>> {
    return this.model.create(data) as Promise<HydratedDocument<T>>;
  }

  findById(id: string): Promise<HydratedDocument<T> | null> {
    return this.model.findById(id).exec();
  }

  findOne(filter: QueryFilter<T>): Promise<HydratedDocument<T> | null> {
    return this.model.findOne(filter).exec();
  }

  find(filter: QueryFilter<T> = {}, sort = '-createdAt'): Promise<HydratedDocument<T>[]> {
    return this.model.find(filter).sort(sort).exec();
  }

  async findPaginated(
    filter: QueryFilter<T>,
    { page = 1, limit = 10, sort = '-createdAt' }: PaginationQuery
  ): Promise<PaginatedResult<T>> {
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(limit)));

    const [items, total] = await Promise.all([
      this.model
        .find(filter)
        .sort(sort)
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean<T[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    return {
      items,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    };
  }

  updateById(id: string, update: UpdateQuery<T>): Promise<HydratedDocument<T> | null> {
    return this.model.findByIdAndUpdate(id, update, { new: true, runValidators: true }).exec();
  }

  updateOne(filter: QueryFilter<T>, update: UpdateQuery<T>): Promise<HydratedDocument<T> | null> {
    return this.model.findOneAndUpdate(filter, update, { new: true, runValidators: true }).exec();
  }

  async deleteById(id: string): Promise<boolean> {
    const res = await this.model.findByIdAndDelete(id).exec();
    return res !== null;
  }

  count(filter: QueryFilter<T> = {}): Promise<number> {
    return this.model.countDocuments(filter).exec();
  }

  async exists(filter: QueryFilter<T>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }
}
