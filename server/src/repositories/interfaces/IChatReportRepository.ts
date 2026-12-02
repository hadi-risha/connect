import type { IChatReport } from '../../interfaces/chat.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IChatReportRepository extends IBaseRepository<IChatReport> {
  /** True if this person already has an open report about the same message (or chat). */
  hasOpenReport(reporterId: string, conversationId: string, messageId?: string): Promise<boolean>;
}
