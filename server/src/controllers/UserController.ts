import type { Request, Response } from 'express';
import type { IUserService } from '../services/interfaces/IUserService';

export class UserController {
  constructor(private readonly users: IUserService) {}

  updateProfile = async (req: Request, res: Response) => {
    const user = await this.users.updateProfile(req.user!.id, req.body);
    res.json({ success: true, message: 'Profile updated', data: { user } });
  };

  changePassword = async (req: Request, res: Response) => {
    await this.users.changePassword(req.user!.id, req.body);
    res.json({
      success: true,
      message: 'Password changed. Please sign in again with your new password',
    });
  };

  uploadAuth = (_req: Request, res: Response) => {
    res.json({ success: true, data: this.users.getUploadAuth() });
  };
}
