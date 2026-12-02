import type { Request, Response } from 'express';
import type { ISessionService } from '../services/interfaces/ISessionService';
import {
  browseSessionsQuerySchema,
  mySessionsQuerySchema,
  recommendedQuerySchema,
  slotsQuerySchema,
} from '../validators/session.validator';

export class SessionController {
  constructor(private readonly sessions: ISessionService) {}

  browse = async (req: Request, res: Response) => {
    const query = browseSessionsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.sessions.browse(query, req.user) });
  };

  recommended = async (req: Request, res: Response) => {
    const { limit } = recommendedQuerySchema.parse(req.query);
    res.json({
      success: true,
      data: { sessions: await this.sessions.recommended(req.user!, limit) },
    });
  };

  categories = async (_req: Request, res: Response) => {
    res.json({ success: true, data: { categories: await this.sessions.categories() } });
  };

  detail = async (req: Request, res: Response) => {
    const session = await this.sessions.getDetail(String(req.params.id), req.user);
    res.json({ success: true, data: { session } });
  };

  slots = async (req: Request, res: Response) => {
    const range = slotsQuerySchema.parse(req.query);
    const slots = await this.sessions.getSlots(String(req.params.id), range, req.user);
    res.json({ success: true, data: { slots } });
  };

  mine = async (req: Request, res: Response) => {
    const query = mySessionsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.sessions.listMine(req.user!.id, query) });
  };

  create = async (req: Request, res: Response) => {
    const session = await this.sessions.create(req.user!.id, req.body);
    res.status(201).json({ success: true, message: 'Session created', data: { session } });
  };

  update = async (req: Request, res: Response) => {
    const session = await this.sessions.update(req.user!.id, String(req.params.id), req.body);
    res.json({ success: true, message: 'Session updated', data: { session } });
  };

  archive = async (req: Request, res: Response) => {
    await this.sessions.archive(req.user!.id, String(req.params.id));
    res.json({ success: true, message: 'Session archived. Existing bookings are not affected' });
  };

  restore = async (req: Request, res: Response) => {
    await this.sessions.restore(req.user!.id, String(req.params.id));
    res.json({ success: true, message: 'Session is live again' });
  };
}
