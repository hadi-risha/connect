import type { Request, Response } from 'express';
import type { IChatReportService } from '../services/interfaces/IChatReportService';
import type { IConversationService } from '../services/interfaces/IConversationService';
import type { IMessageService } from '../services/interfaces/IMessageService';
import { historyQuerySchema, searchQuerySchema } from '../validators/chat.validator';

export class ChatController {
  constructor(
    private readonly conversations: IConversationService,
    private readonly messages: IMessageService,
    private readonly reports: IChatReportService
  ) {}

  private id = (req: Request) => String(req.params.id);
  private me = (req: Request) => req.user!.id;

  // ---- lists and search ----

  list = async (req: Request, res: Response) => {
    res.json({
      success: true,
      data: { conversations: await this.conversations.list(this.me(req)) },
    });
  };

  unreadCount = async (req: Request, res: Response) => {
    res.json({
      success: true,
      data: { count: await this.conversations.unreadTotal(this.me(req)) },
    });
  };

  search = async (req: Request, res: Response) => {
    const { q } = searchQuerySchema.parse(req.query);
    res.json({ success: true, data: { results: await this.conversations.search(req.user!, q) } });
  };

  detail = async (req: Request, res: Response) => {
    const conversation = await this.conversations.get(this.me(req), this.id(req));
    res.json({ success: true, data: { conversation } });
  };

  history = async (req: Request, res: Response) => {
    const query = historyQuerySchema.parse(req.query);
    res.json({
      success: true,
      data: await this.messages.history(this.me(req), this.id(req), query),
    });
  };

  // ---- one-to-one ----

  startDirect = async (req: Request, res: Response) => {
    const conversation = await this.conversations.startDirect(req.user!, req.body.userId);
    res.json({ success: true, data: { conversation } });
  };

  clear = async (req: Request, res: Response) => {
    await this.conversations.clearForMe(this.me(req), this.id(req));
    res.json({ success: true, message: 'Chat deleted' });
  };

  block = async (req: Request, res: Response) => {
    const conversation = await this.conversations.block(this.me(req), this.id(req));
    res.json({ success: true, message: 'Chat blocked', data: { conversation } });
  };

  unblock = async (req: Request, res: Response) => {
    const conversation = await this.conversations.unblock(this.me(req), this.id(req));
    res.json({ success: true, message: 'Chat unblocked', data: { conversation } });
  };

  // ---- groups ----

  createGroup = async (req: Request, res: Response) => {
    const conversation = await this.conversations.createGroup(this.me(req), req.body);
    res.status(201).json({ success: true, message: 'Group created', data: { conversation } });
  };

  updateGroup = async (req: Request, res: Response) => {
    const conversation = await this.conversations.updateGroup(this.me(req), this.id(req), req.body);
    res.json({ success: true, message: 'Group updated', data: { conversation } });
  };

  members = async (req: Request, res: Response) => {
    res.json({
      success: true,
      data: { members: await this.conversations.members(this.me(req), this.id(req)) },
    });
  };

  addMembers = async (req: Request, res: Response) => {
    const result = await this.conversations.addMembers(this.me(req), this.id(req), req.body.emails);
    res.json({ success: true, message: `${result.added.length} added`, data: result });
  };

  removeMember = async (req: Request, res: Response) => {
    await this.conversations.removeMember(this.me(req), this.id(req), String(req.params.userId));
    res.json({ success: true, message: 'Member removed' });
  };

  setMemberRole = async (req: Request, res: Response) => {
    await this.conversations.setMemberRole(
      this.me(req),
      this.id(req),
      String(req.params.userId),
      req.body.role
    );
    res.json({ success: true, message: 'Role updated' });
  };

  leave = async (req: Request, res: Response) => {
    await this.conversations.leave(this.me(req), this.id(req));
    res.json({ success: true, message: 'You left the group' });
  };

  // ---- invites ----

  resetInvite = async (req: Request, res: Response) => {
    const conversation = await this.conversations.resetInvite(this.me(req), this.id(req));
    res.json({ success: true, message: 'New invite link created', data: { conversation } });
  };

  disableInvite = async (req: Request, res: Response) => {
    const conversation = await this.conversations.disableInvite(this.me(req), this.id(req));
    res.json({ success: true, message: 'Invite link turned off', data: { conversation } });
  };

  previewInvite = async (req: Request, res: Response) => {
    const invite = await this.conversations.previewInvite(String(req.params.token));
    res.json({ success: true, data: { invite } });
  };

  joinInvite = async (req: Request, res: Response) => {
    const conversation = await this.conversations.joinByInvite(
      this.me(req),
      String(req.params.token)
    );
    res.json({ success: true, message: 'You joined the group', data: { conversation } });
  };

  // ---- reports ----

  report = async (req: Request, res: Response) => {
    await this.reports.create(this.me(req), req.body);
    res.status(201).json({ success: true, message: 'Thanks. We will review your report' });
  };
}
