import { DateTime } from 'luxon';

export const isValidTimezone = (tz: string): boolean => DateTime.local().setZone(tz).isValid;

export const timeToMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const minutesToTime = (total: number): string =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

/** "13:00" -> "1:00 PM", used in error messages */
export const formatTime12 = (hhmm: string): string => {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${suffix}`;
};

export const isValidDateString = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && DateTime.fromISO(value).isValid;

/** Local wall-clock date + time in a zone -> the exact UTC instant (DST aware). */
export const localToUtc = (date: string, time: string, timezone: string): Date =>
  DateTime.fromISO(`${date}T${time}`, { zone: timezone }).toUTC().toJSDate();

/** A UTC instant -> the local date, time and ISO weekday in a zone. */
export const utcToLocal = (instant: Date, timezone: string) => {
  const dt = DateTime.fromJSDate(instant, { zone: timezone });
  return {
    date: dt.toFormat('yyyy-LL-dd'),
    time: dt.toFormat('HH:mm'),
    weekday: dt.weekday,
  };
};

export const todayIn = (timezone: string): string =>
  DateTime.now().setZone(timezone).toFormat('yyyy-LL-dd');

export const addDays = (date: string, days: number): string =>
  DateTime.fromISO(date).plus({ days }).toFormat('yyyy-LL-dd');

export const weekdayOf = (date: string): number => DateTime.fromISO(date).weekday;

export const daysBetween = (from: string, to: string): number =>
  Math.round(DateTime.fromISO(to).diff(DateTime.fromISO(from), 'days').days);

export const WEEKDAY_NAMES = [
  '',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
