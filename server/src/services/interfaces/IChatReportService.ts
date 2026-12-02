import type { IChatReport } from '../../interfaces/chat.interface';
import type { ReportDto } from '../../validators/chat.validator';

export interface IChatReportService {
  /** Files a report for the admins to review. */
  create(reporterId: string, dto: ReportDto): Promise<IChatReport>;
}
