import type { ISession, SessionSlot } from '../../interfaces/session.interface';

export type SlotSource = Pick<
  ISession,
  'instructorId' | 'durationMinutes' | 'maxParticipants' | 'availability'
> & { id: string };

export interface SlotRange {
  /** "YYYY-MM-DD" in the session's time zone. Defaults to today. */
  from?: string;
  /** Defaults to two weeks after `from`. */
  to?: string;
}

export interface ISlotService {
  /**
   * Bookable occurrences of a session. When a viewer is given, slots that clash
   * with that student's own sessions are flagged too.
   */
  generateSlots(session: SlotSource, range: SlotRange, viewerId?: string): Promise<SessionSlot[]>;

  /** Throws a clear error unless `startAt` is a real slot this student can book right now. */
  getBookableSlot(session: SlotSource, startAt: Date, studentId: string): Promise<SessionSlot>;
}
