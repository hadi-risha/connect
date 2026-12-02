import type { PipelineStage } from 'mongoose';
import { Types } from 'mongoose';
import { ReportStatus } from '../constants';
import type { ReportListItem } from '../interfaces/admin.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type { IChatReport } from '../interfaces/chat.interface';
import { ChatReportModel } from '../models/ChatReport.model';
import { BaseRepository } from './BaseRepository';
import type { IChatReportRepository } from './interfaces/IChatReportRepository';

const person = (as: string) => ({
  _id: { $toString: `$${as}._id` },
  name: `$${as}.name`,
  email: `$${as}.email`,
});

/** Attaches the reporter, the reported person and how many reports exist about them. */
const REPORT_ITEM_STAGES: PipelineStage.FacetPipelineStage[] = [
  { $lookup: { from: 'users', localField: 'reporterId', foreignField: '_id', as: 'reporter' } },
  { $unwind: '$reporter' },
  { $lookup: { from: 'users', localField: 'reportedUserId', foreignField: '_id', as: 'reported' } },
  { $unwind: '$reported' },
  {
    $lookup: {
      from: 'chatreports',
      let: { u: '$reportedUserId' },
      pipeline: [{ $match: { $expr: { $eq: ['$reportedUserId', '$$u'] } } }, { $count: 'n' }],
      as: 'about',
    },
  },
  {
    $project: {
      _id: { $toString: '$_id' },
      reporter: person('reporter'),
      reported: person('reported'),
      conversationId: { $toString: '$conversationId' },
      messageId: { $toString: '$messageId' },
      messageSnapshot: 1,
      reason: 1,
      details: 1,
      status: 1,
      resolutionNote: 1,
      createdAt: 1,
      reportsAboutReported: { $ifNull: [{ $arrayElemAt: ['$about.n', 0] }, 0] },
    },
  },
];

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

  async findListItem(id: string): Promise<ReportListItem | null> {
    const [row] = await this.model.aggregate<ReportListItem>([
      { $match: { _id: new Types.ObjectId(id) } },
      ...REPORT_ITEM_STAGES,
    ]);
    return row ?? null;
  }

  async listForAdmin(
    status: ReportStatus | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedResult<ReportListItem>> {
    const [result] = await this.model.aggregate<{
      items: ReportListItem[];
      total: { n: number }[];
    }>([
      { $match: status ? { status } : {} },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          items: [{ $skip: (page - 1) * limit }, { $limit: limit }, ...REPORT_ITEM_STAGES],
          total: [{ $count: 'n' }],
        },
      },
    ]);

    const total = result.total[0]?.n ?? 0;
    return {
      items: result.items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}
