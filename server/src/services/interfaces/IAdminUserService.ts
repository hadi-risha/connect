import type {
  AdminUserDetail,
  AdminUserView,
  BlockPreview,
  BulkCancelResult,
} from '../../interfaces/admin.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { BlockUserDto, ListUsersQuery } from '../../validators/admin.validator';

export interface BlockOutcome {
  user: AdminUserView;
  cancelled: BulkCancelResult;
}

export interface IAdminUserService {
  list(query: ListUsersQuery): Promise<PaginatedResult<AdminUserView>>;
  detail(userId: string): Promise<AdminUserDetail>;
  /** What blocking would cancel. Changes nothing, so the admin can confirm with eyes open. */
  blockPreview(userId: string): Promise<BlockPreview>;
  block(adminId: string, userId: string, dto: BlockUserDto): Promise<BlockOutcome>;
  unblock(userId: string): Promise<AdminUserView>;
}
