import type { Request, Response } from 'express';
import type { ICallService } from '../services/interfaces/ICallService';
import { makeRoomKey } from '../utils/callRoom';
import { joinInfoQuerySchema } from '../validators/call.validator';

export class CallController {
  constructor(private readonly calls: ICallService) {}

  /** Tells the page whether to show an enabled "Join video call" button. */
  joinInfo = async (req: Request, res: Response) => {
    const { sessionId, startAt } = joinInfoQuerySchema.parse(req.query);
    const info = await this.calls.getJoinInfo(req.user!.id, makeRoomKey(sessionId, startAt));
    res.json({ success: true, data: info });
  };
}
