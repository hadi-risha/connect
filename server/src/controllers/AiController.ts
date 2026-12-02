import type { Request, Response } from 'express';
import type { IAiService } from '../services/interfaces/IAiService';
import { listAiChatsQuerySchema, listAiRatingsQuerySchema } from '../validators/ai.validator';

export class AiController {
  constructor(private readonly ai: IAiService) {}

  private me = (req: Request) => req.user!.id;

  ask = async (req: Request, res: Response) => {
    const reply = await this.ai.ask(this.me(req), req.body);
    res.json({ success: true, data: reply });
  };

  list = async (req: Request, res: Response) => {
    const { page, limit } = listAiChatsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.ai.list(this.me(req), page, limit) });
  };

  detail = async (req: Request, res: Response) => {
    const chat = await this.ai.get(this.me(req), String(req.params.id));
    res.json({ success: true, data: { chat } });
  };

  remove = async (req: Request, res: Response) => {
    await this.ai.remove(this.me(req), String(req.params.id));
    res.json({ success: true, message: 'Chat deleted' });
  };

  rate = async (req: Request, res: Response) => {
    await this.ai.rate(this.me(req), String(req.params.id), String(req.params.messageId), req.body);
    res.json({ success: true, message: 'Thanks for your feedback' });
  };

  // ---- admin ----

  adminRatings = async (req: Request, res: Response) => {
    const query = listAiRatingsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.ai.listRatings(query) });
  };
}
