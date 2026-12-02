import { Types } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { NotificationType, ReportStatus } from '../constants';
import type { ReportListItem } from '../interfaces/admin.interface';
import type { IChatReport } from '../interfaces/chat.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import { toChatUser, toMessageView } from '../mappers/chat.mapper';
import type { IChatReportRepository } from '../repositories/interfaces/IChatReportRepository';
import type { IMessageRepository } from '../repositories/interfaces/IMessageRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import type { ListReportsQuery, ResolveReportDto } from '../validators/admin.validator';
import type { IMessageService } from './interfaces/IMessageService';
import type { IModerationService, ReportContext } from './interfaces/IModerationService';
import type { INotificationService } from './interfaces/INotificationService';

const CONTEXT_BEFORE = 10;
const CONTEXT_AFTER = 5;

export class ModerationService implements IModerationService {
  constructor(
    private readonly reports: IChatReportRepository,
    private readonly messages: IMessageRepository,
    private readonly messageService: IMessageService,
    private readonly users: IUserRepository,
    private readonly notifications: INotificationService
  ) {}

  listReports(query: ListReportsQuery): Promise<PaginatedResult<ReportListItem>> {
    return this.reports.listForAdmin(query.status, query.page, query.limit);
  }

  async context(reportId: string): Promise<ReportContext> {
    const report = await this.mustFind(reportId);
    const item = await this.reports.findListItem(report.id);
    if (!item) throw ApiError.notFound('Report not found');

    // a report about a whole one-to-one chat has no single message: show the latest ones
    const anchor =
      report.messageId?.toString() ??
      (await this.messages.latest(report.conversationId.toString()))?.id;
    const docs = anchor
      ? await this.messages.listAround(
          report.conversationId.toString(),
          anchor,
          CONTEXT_BEFORE,
          CONTEXT_AFTER
        )
      : [];

    const senderIds = [...new Set(docs.map((m) => m.senderId.toString()))];
    const senders = new Map(
      (senderIds.length ? await this.users.findByIds(senderIds) : []).map((u) => [
        u.id,
        toChatUser(u),
      ])
    );

    return {
      report: item,
      messages: docs.map((m) => toMessageView(m, senders)),
      reportedMessageId: report.messageId?.toString(),
    };
  }

  async resolve(adminId: string, reportId: string, dto: ResolveReportDto): Promise<IChatReport> {
    const report = await this.mustFind(reportId);
    if (report.status !== ReportStatus.OPEN) {
      throw ApiError.conflict('This report was already reviewed', 'ALREADY_REVIEWED');
    }
    if (dto.deleteMessage && !report.messageId) {
      throw ApiError.badRequest('This report is not about a single message', 'NO_MESSAGE');
    }

    // remove the message first: if that fails, the report stays open and can be retried
    if (dto.deleteMessage && report.messageId) {
      await this.messageService.adminRemove(report.messageId.toString());
    }

    report.status = dto.status;
    report.resolutionNote = dto.note;
    report.reviewedBy = new Types.ObjectId(adminId);
    report.reviewedAt = new Date();
    await report.save();

    await this.notifications.notify({
      userId: report.reporterId.toString(),
      type: NotificationType.REPORT_UPDATE,
      title: 'We reviewed your report',
      message:
        dto.status === ReportStatus.RESOLVED
          ? `Thanks for reporting. We took action. ${dto.note}`
          : `Thanks for reporting. We did not find a problem this time. ${dto.note}`,
      dedupeKey: `report:${report.id}`,
    });
    return report;
  }

  private async mustFind(reportId: string) {
    if (!Types.ObjectId.isValid(reportId)) throw ApiError.notFound('Report not found');
    const report = await this.reports.findById(reportId);
    if (!report) throw ApiError.notFound('Report not found');
    return report;
  }
}
