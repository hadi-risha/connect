import { ReportStatus } from '../constants';
import type { IChatReport } from '../interfaces/chat.interface';
import { ChatReportModel } from '../models/ChatReport.model';
import { BaseRepository } from './BaseRepository';
import type { IChatReportRepository } from './interfaces/IChatReportRepository';

export class ChatReportRepository
  extends BaseRepository<IChatReport>
  implements IChatReportRepository
{
  constructor() {
    super(ChatReportModel);
  }

  hasOpenReport(reporterId: string, conversationId: string, messageId?: string): Promise<boolean> {
    return this.exists({
      reporterId,
      conversationId,
      status: ReportStatus.OPEN,
      ...(messageId ? { messageId } : { messageId: { $exists: false } }),
    });
  }
}
