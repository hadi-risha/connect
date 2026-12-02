import type { ReportStatus } from '../../constants';
import type { ReportListItem } from '../../interfaces/admin.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { IChatReport } from '../../interfaces/chat.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IChatReportRepository extends IBaseRepository<IChatReport> {
  findListItem(id: string): Promise<ReportListItem | null>;
  listForAdmin(
    status: ReportStatus | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedResult<ReportListItem>>;
  /** True if this person already has an open report about the same message (or chat). */
  hasOpenReport(reporterId: string, conversationId: string, messageId?: string): Promise<boolean>;
}
