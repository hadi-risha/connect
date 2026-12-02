import type { AuthUser } from '../../interfaces/auth.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type {
  CategoryCount,
  ISession,
  SessionDetail,
  SessionListItem,
  SessionSlot,
} from '../../interfaces/session.interface';
import type {
  BrowseSessionsQueryDto,
  MySessionsQueryDto,
  SessionBodyDto,
  SlotsQueryDto,
} from '../../validators/session.validator';

export interface ISessionService {
  // instructor
  create(instructorId: string, dto: SessionBodyDto): Promise<SessionDetail>;
  update(instructorId: string, sessionId: string, dto: SessionBodyDto): Promise<SessionDetail>;
  archive(instructorId: string, sessionId: string): Promise<void>;
  restore(instructorId: string, sessionId: string): Promise<void>;
  listMine(instructorId: string, query: MySessionsQueryDto): Promise<PaginatedResult<ISession>>;

  // everyone (viewer is optional)
  browse(
    query: BrowseSessionsQueryDto,
    viewer?: AuthUser
  ): Promise<PaginatedResult<SessionListItem>>;
  /** Sessions picked from what this student booked and searched for. */
  recommended(viewer: AuthUser, limit: number): Promise<SessionListItem[]>;
  getDetail(sessionId: string, viewer?: AuthUser): Promise<SessionDetail>;
  getSlots(sessionId: string, range: SlotsQueryDto, viewer?: AuthUser): Promise<SessionSlot[]>;
  categories(): Promise<CategoryCount[]>;
}
