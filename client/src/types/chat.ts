export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface ChatUser { _id: string; name: string; avatarUrl?: string; role?: string }

export interface Message {
  _id: string;
  conversationId: string;
  sender: ChatUser;
  type: 'text' | 'image' | 'system';
  text?: string;
  imageUrl?: string;
  reactions: { userId: string; emoji: Reaction }[];
  editedAt?: string;
  deleted: boolean;
  createdAt: string;
  clientId?: string;
}

export interface Conversation {
  _id: string;
  type: 'one_to_one' | 'group';
  name?: string;
  bio?: string;
  other?: ChatUser;
  memberCount: number;
  myRole: 'admin' | 'member';
  unreadCount: number;
  lastMessage?: { type: string; text?: string; senderId?: string; senderName?: string; createdAt: string; deleted?: boolean };
  lastMessageAt: string;
  otherLastReadAt?: string;
  blocked?: { byMe: boolean; byOther: boolean };
  inviteLink?: string;
}

export interface Member { user: ChatUser; role: 'admin' | 'member'; joinedAt: string }
export interface SearchResult extends ChatUser { headline?: string; conversationId?: string }

export type NotificationKind =
  | 'booking_confirmed' | 'booking_cancelled' | 'session_reminder' | 'refund_issued'
  | 'instructor_application' | 'new_message' | 'system_announcement' | 'report_update';

export interface AppNotification {
  _id: string;
  type: NotificationKind;
  title: string;
  message: string;
  meta?: { bookingId?: string; sessionId?: string; startAt?: string };
  isRead: boolean;
  createdAt: string;
}

export interface Announcement {
  _id: string;
  title: string;
  message: string;
  level: 'info' | 'warning';
}
