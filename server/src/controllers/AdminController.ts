import type { Request, Response } from 'express';
import type { IAdminUserService } from '../services/interfaces/IAdminUserService';
import type { IDashboardService } from '../services/interfaces/IDashboardService';
import type { IModerationService } from '../services/interfaces/IModerationService';
import { listReportsQuerySchema, listUsersQuerySchema } from '../validators/admin.validator';

export class AdminController {
  constructor(
    private readonly dashboard: IDashboardService,
    private readonly users: IAdminUserService,
    private readonly moderation: IModerationService
  ) {}

  private id = (req: Request) => String(req.params.id);

  // ---- dashboard ----

  dashboardData = async (_req: Request, res: Response) => {
    res.json({ success: true, data: await this.dashboard.get() });
  };

  // ---- users ----

  listUsers = async (req: Request, res: Response) => {
    const query = listUsersQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.users.list(query) });
  };

  userDetail = async (req: Request, res: Response) => {
    res.json({ success: true, data: await this.users.detail(this.id(req)) });
  };

  blockPreview = async (req: Request, res: Response) => {
    res.json({ success: true, data: { preview: await this.users.blockPreview(this.id(req)) } });
  };

  block = async (req: Request, res: Response) => {
    const outcome = await this.users.block(req.user!.id, this.id(req), req.body);
    const c = outcome.cancelled;
    res.json({
      success: true,
      message:
        c.cancelled + c.releasedHolds > 0
          ? `Account blocked. ${c.cancelled} booking(s) cancelled and refunded`
          : 'Account blocked',
      data: outcome,
    });
  };

  unblock = async (req: Request, res: Response) => {
    const user = await this.users.unblock(this.id(req));
    res.json({ success: true, message: 'Account unblocked', data: { user } });
  };

  // ---- chat reports ----

  listReports = async (req: Request, res: Response) => {
    const query = listReportsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.moderation.listReports(query) });
  };

  reportContext = async (req: Request, res: Response) => {
    res.json({ success: true, data: await this.moderation.context(this.id(req)) });
  };

  resolveReport = async (req: Request, res: Response) => {
    await this.moderation.resolve(req.user!.id, this.id(req), req.body);
    res.json({ success: true, message: 'Report updated' });
  };
}
