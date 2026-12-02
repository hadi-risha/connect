import { Types } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { ChatType, MessageType, ReportStatus } from '../constants';
import type { IChatReport } from '../interfaces/chat.interface';
import type { IChatReportRepository } from '../repositories/interfaces/IChatReportRepository';
import type { IConversationRepository } from '../repositories/interfaces/IConversationRepository';
import type { IMessageRepository } from '../repositories/interfaces/IMessageRepository';
import type { ReportDto } from '../validators/chat.validator';
import type { IChatReportService } from './interfaces/IChatReportService';

export class ChatReportService implements IChatReportService {
  constructor(
    private readonly reports: IChatReportRepository,
    private readonly conversations: IConversationRepository,
    private readonly messages: IMessageRepository
  ) {}

  async create(reporterId: string, dto: ReportDto): Promise<IChatReport> {
    const conv = await this.conversations.findForMember(dto.conversationId, reporterId);
    if (!conv) throw ApiError.notFound('Conversation not found');

    let reportedUserId: string;
    let snapshot: string | undefined;

    if (dto.messageId) {
      const message = await this.messages.findById(dto.messageId);
      if (!message || message.conversationId.toString() !== conv.id) {
        throw ApiError.notFound('Message not found');
      }
      if (message.type === MessageType.SYSTEM) {
        throw ApiError.badRequest('System messages cannot be reported');
      }
      reportedUserId = message.senderId.toString();
      snapshot = message.deletedAt ? undefined : (message.text ?? message.imageUrl);
    } else if (conv.type === ChatType.ONE_TO_ONE) {
      // reporting the whole one-to-one chat means reporting the other person
      reportedUserId = conv.members
        .find((m) => m.userId.toString() !== reporterId)!
        .userId.toString();
    } else {
      throw ApiError.badRequest('Choose the message you want to report', 'MESSAGE_REQUIRED');
    }

    if (reportedUserId === reporterId) {
      throw ApiError.badRequest('You cannot report yourself');
    }
    if (await this.reports.hasOpenReport(reporterId, conv.id, dto.messageId)) {
      throw ApiError.conflict(
        'You have already reported this. We are looking into it',
        'ALREADY_REPORTED'
      );
    }

    return this.reports.create({
      reporterId: new Types.ObjectId(reporterId),
      reportedUserId: new Types.ObjectId(reportedUserId),
      conversationId: conv._id,
      messageId: dto.messageId ? new Types.ObjectId(dto.messageId) : undefined,
      messageSnapshot: snapshot,
      reason: dto.reason,
      details: dto.details,
      status: ReportStatus.OPEN,
    });
  }
}
