import type { Request, Response } from 'express';
import type { IInstructorService } from '../services/interfaces/IInstructorService';
import { listApplicationsQuerySchema } from '../validators/instructor.validator';

export class InstructorController {
  constructor(private readonly instructors: IInstructorService) {}

  // ---- student: become an instructor ----

  apply = async (req: Request, res: Response) => {
    const application = await this.instructors.apply(req.user!.id, req.body);
    res.status(201).json({
      success: true,
      message: 'Application sent. We will review it soon',
      data: { application },
    });
  };

  myApplication = async (req: Request, res: Response) => {
    const application = await this.instructors.getMyApplication(req.user!.id);
    res.json({ success: true, data: { application } });
  };

  // ---- instructor: own profile ----

  myProfile = async (req: Request, res: Response) => {
    const profile = await this.instructors.getMyProfile(req.user!.id);
    res.json({ success: true, data: { profile } });
  };

  updateMyProfile = async (req: Request, res: Response) => {
    const profile = await this.instructors.updateMyProfile(req.user!.id, req.body);
    res.json({ success: true, message: 'Profile saved', data: { profile } });
  };

  // ---- anyone signed in: view an instructor ----

  publicProfile = async (req: Request, res: Response) => {
    const instructor = await this.instructors.getPublicProfile(String(req.params.id));
    res.json({ success: true, data: { instructor } });
  };

  // ---- admin: review applications ----

  listApplications = async (req: Request, res: Response) => {
    const query = listApplicationsQuerySchema.parse(req.query);
    const result = await this.instructors.listApplications(query);
    res.json({ success: true, data: result });
  };

  approve = async (req: Request, res: Response) => {
    await this.instructors.approveApplication(req.user!.id, String(req.params.id));
    res.json({ success: true, message: 'Application approved. The user is now an instructor' });
  };

  reject = async (req: Request, res: Response) => {
    await this.instructors.rejectApplication(req.user!.id, String(req.params.id), req.body.reason);
    res.json({ success: true, message: 'Application rejected' });
  };
}
