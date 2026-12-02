import { Types, type HydratedDocument } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { InstructorApplicationStatus, NotificationType, Role } from '../constants';
import * as text from '../utils/notificationText';
import type { INotificationService } from './interfaces/INotificationService';
import type {
  ApplicationListItem,
  IInstructorApplication,
  IInstructorProfile,
  InstructorDetails,
  PublicInstructor,
} from '../interfaces/instructor.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type { PublicUser } from '../interfaces/user.interface';
import { toPublicUser } from '../mappers/user.mapper';
import type { IInstructorApplicationRepository } from '../repositories/interfaces/IInstructorApplicationRepository';
import type { IInstructorProfileRepository } from '../repositories/interfaces/IInstructorProfileRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import type {
  InstructorDetailsDto,
  ListApplicationsQuery,
} from '../validators/instructor.validator';
import type { IInstructorService } from './interfaces/IInstructorService';

const pickDetails = (src: InstructorDetails): InstructorDetails => ({
  headline: src.headline,
  bio: src.bio,
  expertise: src.expertise,
  experienceYears: src.experienceYears,
  languages: src.languages,
  education: src.education,
});

export class InstructorService implements IInstructorService {
  constructor(
    private readonly users: IUserRepository,
    private readonly applications: IInstructorApplicationRepository,
    private readonly profiles: IInstructorProfileRepository,
    private readonly notifications: INotificationService
  ) {}

  // ---- student side ----

  async apply(userId: string, dto: InstructorDetailsDto): Promise<IInstructorApplication> {
    const user = await this.users.findById(userId);
    if (!user) throw ApiError.notFound('Account not found');

    if (user.instructorApproved || user.role === Role.INSTRUCTOR) {
      throw ApiError.conflict('You are already an instructor', 'ALREADY_INSTRUCTOR');
    }
    if (await this.applications.findPendingByUser(userId)) {
      throw ApiError.conflict('Your application is already under review', 'APPLICATION_PENDING');
    }

    return this.applications.create({
      ...dto,
      userId: user._id,
      status: InstructorApplicationStatus.PENDING,
    });
  }

  async getMyApplication(userId: string): Promise<IInstructorApplication | null> {
    return this.applications.findLatestByUser(userId);
  }

  // ---- instructor side ----

  async getMyProfile(userId: string): Promise<InstructorDetails> {
    const profile = await this.profiles.findByUserId(userId);
    if (!profile) throw ApiError.notFound('Instructor profile not found');
    return pickDetails(profile);
  }

  async updateMyProfile(userId: string, dto: InstructorDetailsDto): Promise<InstructorDetails> {
    const profile = await this.profiles.upsertByUserId(userId, dto);
    return pickDetails(profile);
  }

  async getPublicProfile(instructorId: string): Promise<PublicInstructor> {
    const user = await this.users.findById(instructorId);
    // Someone who switched back to student, or was blocked, is not shown.
    if (!user || user.role !== Role.INSTRUCTOR || user.isBlocked) {
      throw ApiError.notFound('Instructor not found');
    }
    const profile: HydratedDocument<IInstructorProfile> | null =
      await this.profiles.findByUserId(instructorId);
    if (!profile) throw ApiError.notFound('Instructor not found');

    return {
      id: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl,
      timezone: user.timezone,
      profile: pickDetails(profile),
    };
  }

  // ---- admin side ----

  listApplications(query: ListApplicationsQuery): Promise<PaginatedResult<ApplicationListItem>> {
    return this.applications.listWithApplicant(query.status, query);
  }

  async approveApplication(adminId: string, applicationId: string): Promise<PublicUser> {
    const application = await this.getPendingApplication(applicationId);

    // Order matters: if something fails half way, approving again is safe.
    await this.profiles.upsertByUserId(application.userId.toString(), pickDetails(application));
    const user = await this.users.updateById(application.userId.toString(), {
      role: Role.INSTRUCTOR,
      instructorApproved: true,
    });
    if (!user) throw ApiError.notFound('Applicant no longer exists');

    application.status = InstructorApplicationStatus.APPROVED;
    application.reviewedBy = new Types.ObjectId(adminId);
    application.reviewedAt = new Date();
    await application.save();

    await this.notifications.notify({
      userId: user.id,
      type: NotificationType.INSTRUCTOR_APPLICATION,
      ...text.applicationApproved(),
      email: true,
      dedupeKey: `application:${applicationId}`,
    });
    return toPublicUser(user);
  }

  async rejectApplication(adminId: string, applicationId: string, reason: string): Promise<void> {
    const application = await this.getPendingApplication(applicationId);

    application.status = InstructorApplicationStatus.REJECTED;
    application.rejectionReason = reason;
    application.reviewedBy = new Types.ObjectId(adminId);
    application.reviewedAt = new Date();
    await application.save();

    await this.notifications.notify({
      userId: application.userId.toString(),
      type: NotificationType.INSTRUCTOR_APPLICATION,
      ...text.applicationRejected(reason),
      email: true,
      dedupeKey: `application:${applicationId}`,
    });
  }

  private async getPendingApplication(id: string) {
    const application = await this.applications.findById(id);
    if (!application) throw ApiError.notFound('Application not found');
    if (application.status !== InstructorApplicationStatus.PENDING) {
      throw ApiError.conflict('This application has already been reviewed', 'ALREADY_REVIEWED');
    }
    return application;
  }
}
