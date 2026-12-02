export interface PaginationQuery {
  page?: number;
  limit?: number;
  sort?: string; // e.g. "-createdAt"
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
