import { Types } from 'mongoose';

/** One room per session slot: every student booked on that slot and the instructor share it. */
export const makeRoomKey = (sessionId: string, startAt: Date): string =>
  `${sessionId}:${startAt.getTime()}`;

export function parseRoomKey(key: string): { sessionId: string; startAt: Date } | null {
  const match = /^([a-f0-9]{24}):(\d{10,14})$/.exec(key);
  if (!match || !Types.ObjectId.isValid(match[1])) return null;
  return { sessionId: match[1], startAt: new Date(Number(match[2])) };
}

export const roomChannel = (roomKey: string): string => `call:${roomKey}`;
