import type {
  ApplicationListItem,
  IInstructorApplication,
  InstructorDetails,
  PublicInstructor,
} from '../../interfaces/instructor.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { PublicUser } from '../../interfaces/user.interface';
import type {
  InstructorDetailsDto,
  ListApplicationsQuery,
} from '../../validators/instructor.validator';

export interface IInstructorService {
  // student side
  apply(userId: string, dto: InstructorDetailsDto): Promise<IInstructorApplication>;
  getMyApplication(userId: string): Promise<IInstructorApplication | null>;

  // instructor side
  getMyProfile(userId: string): Promise<InstructorDetails>;
  updateMyProfile(userId: string, dto: InstructorDetailsDto): Promise<InstructorDetails>;
  getPublicProfile(instructorId: string): Promise<PublicInstructor>;

  // admin side
  listApplications(query: ListApplicationsQuery): Promise<PaginatedResult<ApplicationListItem>>;
  approveApplication(adminId: string, applicationId: string): Promise<PublicUser>;
  rejectApplication(adminId: string, applicationId: string, reason: string): Promise<void>;
}
