import { ApiError } from '../common/errors/ApiError';
import { BUSINESS } from '../config/business';
import { SlotConflict } from '../constants';
import type { SessionSlot } from '../interfaces/session.interface';
import type { IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import { addDays, daysBetween, localToUtc, todayIn, utcToLocal, weekdayOf } from '../utils/time';
import type { ISlotService, SlotRange, SlotSource } from './interfaces/ISlotService';

const MINUTE_MS = 60_000;

interface Candidate {
  start: Date;
  end: Date;
}

const overlaps = (a: Candidate, bStart: Date, bEnd: Date) => a.start < bEnd && bStart < a.end;

export class SlotService implements ISlotService {
  constructor(private readonly bookings: IBookingRepository) {}

  async generateSlots(
    session: SlotSource,
    range: SlotRange,
    viewerId?: string
  ): Promise<SessionSlot[]> {
    const candidates = this.buildCandidates(session, range);
    if (candidates.length === 0) return [];

    const rangeStart = candidates[0].start;
    const rangeEnd = candidates[candidates.length - 1].end;

    const [seatsTaken, instructorBookings, studentBookings] = await Promise.all([
      this.bookings.seatsTakenBySlot(session.id, rangeStart, rangeEnd),
      this.bookings.findActiveForUserBetween(
        'instructor',
        session.instructorId.toString(),
        rangeStart,
        rangeEnd
      ),
      viewerId
        ? this.bookings.findActiveForUserBetween('student', viewerId, rangeStart, rangeEnd)
        : Promise.resolve([]),
    ]);

    const isThisSlot = (b: { sessionId: unknown; startAt: Date }, c: Candidate) =>
      String(b.sessionId) === session.id && b.startAt.getTime() === c.start.getTime();

    return candidates.map((c) => {
      const seatsLeft = Math.max(
        0,
        session.maxParticipants - (seatsTaken.get(c.start.getTime()) ?? 0)
      );

      let conflict: SlotConflict | null = null;
      if (studentBookings.some((b) => isThisSlot(b, c))) {
        conflict = SlotConflict.ALREADY_BOOKED;
      } else if (studentBookings.some((b) => overlaps(c, b.startAt, b.endAt))) {
        conflict = SlotConflict.STUDENT_BUSY;
      } else if (
        // other students on the same slot of the same session are fine (group sessions)
        instructorBookings.some((b) => !isThisSlot(b, c) && overlaps(c, b.startAt, b.endAt))
      ) {
        conflict = SlotConflict.INSTRUCTOR_BUSY;
      }

      return {
        startAt: c.start.toISOString(),
        endAt: c.end.toISOString(),
        seatsTotal: session.maxParticipants,
        seatsLeft,
        conflict,
        bookable: seatsLeft > 0 && conflict === null,
      };
    });
  }

  async getBookableSlot(
    session: SlotSource,
    startAt: Date,
    studentId: string
  ): Promise<SessionSlot> {
    const day = utcToLocal(startAt, session.availability.timezone).date;
    const slots = await this.generateSlots(session, { from: day, to: day }, studentId);
    const slot = slots.find((s) => new Date(s.startAt).getTime() === startAt.getTime());

    if (!slot) {
      throw ApiError.conflict('This time is not available for this session', 'SLOT_UNAVAILABLE');
    }
    if (slot.conflict === SlotConflict.ALREADY_BOOKED) {
      throw ApiError.conflict('You have already booked this slot', 'ALREADY_BOOKED');
    }
    if (slot.conflict === SlotConflict.STUDENT_BUSY) {
      throw ApiError.conflict('You already have another session at this time', 'STUDENT_BUSY');
    }
    if (slot.conflict === SlotConflict.INSTRUCTOR_BUSY) {
      throw ApiError.conflict('The instructor is busy at this time', 'INSTRUCTOR_BUSY');
    }
    if (slot.seatsLeft === 0) {
      throw ApiError.conflict('This slot is full', 'SLOT_FULL');
    }
    return slot;
  }

  /** Every slot the weekly timetable produces in range, minus blocked dates and too-soon starts. */
  private buildCandidates(session: SlotSource, range: SlotRange): Candidate[] {
    const { timezone, weeklySlots, blockedDates, bookingWindowDays } = session.availability;

    const today = todayIn(timezone);
    const windowEnd = addDays(today, bookingWindowDays);

    // past dates are never offered
    const from = range.from && range.from > today ? range.from : today;
    let to = range.to ?? addDays(from, 13);
    if (to > windowEnd) to = windowEnd;
    if (daysBetween(from, to) > BUSINESS.MAX_SLOT_RANGE_DAYS) {
      to = addDays(from, BUSINESS.MAX_SLOT_RANGE_DAYS);
    }
    if (from > to) return [];

    const blocked = new Set(blockedDates);
    const earliest = Date.now() + BUSINESS.MIN_LEAD_MINUTES * MINUTE_MS;
    const out: Candidate[] = [];

    for (let date = from; date <= to; date = addDays(date, 1)) {
      if (blocked.has(date)) continue;
      const weekday = weekdayOf(date);

      for (const slot of weeklySlots) {
        if (slot.weekday !== weekday) continue;
        const start = localToUtc(date, slot.startTime, timezone);
        if (start.getTime() < earliest) continue;
        out.push({ start, end: new Date(start.getTime() + session.durationMinutes * MINUTE_MS) });
      }
    }

    return out.sort((a, b) => a.start.getTime() - b.start.getTime());
  }
}
