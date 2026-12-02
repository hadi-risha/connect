import type { HydratedDocument, QueryFilter, UpdateQuery } from 'mongoose';
import type { PaginatedResult, PaginationQuery } from '../../interfaces/pagination.interface';

export interface IBaseRepository<T> {
  create(data: Partial<T>): Promise<HydratedDocument<T>>;
  findById(id: string): Promise<HydratedDocument<T> | null>;
  findOne(filter: QueryFilter<T>): Promise<HydratedDocument<T> | null>;
  find(filter?: QueryFilter<T>, sort?: string): Promise<HydratedDocument<T>[]>;
  findPaginated(filter: QueryFilter<T>, query: PaginationQuery): Promise<PaginatedResult<T>>;
  updateById(id: string, update: UpdateQuery<T>): Promise<HydratedDocument<T> | null>;
  updateOne(filter: QueryFilter<T>, update: UpdateQuery<T>): Promise<HydratedDocument<T> | null>;
  deleteById(id: string): Promise<boolean>;
  count(filter?: QueryFilter<T>): Promise<number>;
  exists(filter: QueryFilter<T>): Promise<boolean>;
}
