import type { WeeklySlot } from '../interfaces/session.interface';
import { formatTime12, timeToMinutes, WEEKDAY_NAMES } from './time';

const MINUTES_IN_DAY = 24 * 60;

/**
 * Checks a weekly timetable for one session duration.
 * Returns a human readable problem, or null when it is fine.
 *
 * Example: duration 120 min with slots at 1:00 PM and 2:00 PM -> the 1 PM
 * slot runs until 3 PM, so 2 PM overlaps it.
 */
export function findWeeklySlotProblem(slots: WeeklySlot[], durationMinutes: number): string | null {
  const sorted = [...slots].sort(
    (a, b) => a.weekday - b.weekday || timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
  );

  for (let i = 0; i < sorted.length; i++) {
    const slot = sorted[i];
    const start = timeToMinutes(slot.startTime);

    if (start + durationMinutes > MINUTES_IN_DAY) {
      return `${WEEKDAY_NAMES[slot.weekday]} ${formatTime12(slot.startTime)} would run past midnight. Pick an earlier start or a shorter session`;
    }

    const next = sorted[i + 1];
    if (next && next.weekday === slot.weekday) {
      if (timeToMinutes(next.startTime) === start) {
        return `${WEEKDAY_NAMES[slot.weekday]} ${formatTime12(slot.startTime)} is added twice`;
      }
      if (start + durationMinutes > timeToMinutes(next.startTime)) {
        return `${WEEKDAY_NAMES[slot.weekday]} ${formatTime12(slot.startTime)} lasts ${durationMinutes} minutes, so ${formatTime12(next.startTime)} overlaps it`;
      }
    }
  }
  return null;
}

/** True when two weekly slots (same zone) overlap in time on the same weekday. */
export function weeklySlotsOverlap(
  a: WeeklySlot,
  aDuration: number,
  b: WeeklySlot,
  bDuration: number
): boolean {
  if (a.weekday !== b.weekday) return false;
  const aStart = timeToMinutes(a.startTime);
  const bStart = timeToMinutes(b.startTime);
  return aStart < bStart + bDuration && bStart < aStart + aDuration;
}
