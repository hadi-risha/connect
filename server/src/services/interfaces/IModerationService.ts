import type { ReportListItem } from '../../interfaces/admin.interface';
import type { IChatReport, MessageView } from '../../interfaces/chat.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { ListReportsQuery, ResolveReportDto } from '../../validators/admin.validator';

export interface ReportContext {
  report: ReportListItem;
  /** The reported message and the ones around it, oldest first */
  messages: MessageView[];
  reportedMessageId?: string;
}

export interface IModerationService {
  listReports(query: ListReportsQuery): Promise<PaginatedResult<ReportListItem>>;
  /** What was said around the reported message, so the admin can judge it in context. */
  context(reportId: string): Promise<ReportContext>;
  resolve(adminId: string, reportId: string, dto: ResolveReportDto): Promise<IChatReport>;
}
