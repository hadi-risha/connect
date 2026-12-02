import type { Types } from 'mongoose';
import type { AiMessageRole } from '../constants';

export interface IAiMessage {
  _id: Types.ObjectId;
  role: AiMessageRole;
  text: string;
  /** 1 to 5, set when the user rates an answer */
  rating?: number;
  createdAt: Date;
}

export interface IAiChat {
  userId: Types.ObjectId;
  title: string;
  messages: IAiMessage[];
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAiRating {
  userId: Types.ObjectId;
  chatId: Types.ObjectId;
  messageId: Types.ObjectId;
  /** What the user asked and what the assistant answered, copied so the admin sees both */
  question: string;
  answer: string;
  score: number;
  comment?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ---------------------------------------------------------------- views

export interface AiMessageView {
  _id: string;
  role: AiMessageRole;
  text: string;
  rating?: number;
  createdAt: Date;
}

export interface AiChatSummary {
  _id: string;
  title: string;
  messageCount: number;
  lastMessageAt: Date;
}

export interface AiChatView extends AiChatSummary {
  messages: AiMessageView[];
}

export interface AiRatingItem {
  _id: string;
  score: number;
  comment?: string;
  question: string;
  answer: string;
  user: { _id: string; name: string; email: string };
  createdAt: Date;
}

export interface AiRatingSummary {
  count: number;
  average: number;
  /** How many ratings each star value got, "1" to "5" */
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
}
