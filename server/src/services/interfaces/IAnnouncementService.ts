import type { Role } from '../../constants';
import type { IAnnouncement } from '../../interfaces/notification.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from '../../validators/notification.validator';

export interface IAnnouncementService {
  /** Saves the announcement and sends a notification to everyone in the audience. */
  create(adminId: string, dto: CreateAnnouncementDto): Promise<IAnnouncement>;
  list(page: number, limit: number): Promise<PaginatedResult<IAnnouncement>>;
  /** Edits the announcement and the notifications already delivered for it. */
  update(id: string, dto: UpdateAnnouncementDto): Promise<IAnnouncement>;
  remove(id: string): Promise<void>;
  /** Announcements still running that apply to this role, for the banner. */
  activeFor(role: Role): Promise<IAnnouncement[]>;
}
