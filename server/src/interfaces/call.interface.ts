import type { Role } from '../constants';
import type { ChatUser } from './chat.interface';

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/** What the server has verified about someone who wants to join a call. */
export interface CallAccess {
  roomKey: string;
  sessionId: string;
  title: string;
  role: Role.INSTRUCTOR | Role.STUDENT;
  /** Students only: the booking that gives them a seat (and where attendance is recorded) */
  bookingId?: string;
  startAt: Date;
  endAt: Date;
  opensAt: Date;
}

/** A person in a call, as the other participants may see them. */
export interface PublicPeer {
  socketId: string;
  user: ChatUser;
  role: Role.INSTRUCTOR | Role.STUDENT;
  mic: boolean;
  cam: boolean;
  screen: boolean;
  joinedAt: Date;
}

export interface MediaState {
  mic: boolean;
  cam: boolean;
  screen: boolean;
}

export interface CallJoinInfo {
  canJoin: boolean;
  /** Why not, when canJoin is false */
  code?: string;
  message?: string;
  roomKey?: string;
  opensAt?: Date;
  closesAt?: Date;
  role?: Role.INSTRUCTOR | Role.STUDENT;
  /** Only when the person may join */
  iceServers?: IceServer[];
}

export interface CallWindow {
  roomKey: string;
  opensAt: Date;
  closesAt: Date;
  canJoinNow: boolean;
}
