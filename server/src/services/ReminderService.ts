import type { HydratedDocument } from 'mongoose';
import { NotificationType } from '../constants';
import type { IBooking } from '../interfaces/booking.interface';
import type { IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import type { ISessionRepository } from '../repositories/interfaces/ISessionRepository';
import { reminder } from '../utils/notificationText';
import type { INotificationService } from './interfaces/INotificationService';
import type { IReminderService } from './interfaces/IReminderService';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const BATCH = 500;

type When = '24h' | '15m';

export class ReminderService implements IReminderService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly sessions: ISessionRepository,
    private readonly notifications: INotificationService
  ) {}

  async sendDueReminders(since: Date): Promise<void> {
    const now = Date.now();

    // A reminder is due when "start minus 24h" (or 15 min) falls between the last check and now.
    // Looking back to `since` means a short outage does not swallow reminders.
    const dayBefore = await this.bookings.findConfirmedStartingBetween(
      new Date(Math.max(since.getTime() + DAY_MS, now)),
      new Date(now + DAY_MS),
      BATCH
    );
    // Booked less than 24h ahead? The booking confirmation is reminder enough.
    const bookedInAdvance = dayBefore.filter(
      (b) => b.createdAt.getTime() <= b.startAt.getTime() - DAY_MS
    );
    await this.send(bookedInAdvance, '24h');

    const soon = await this.bookings.findConfirmedStartingBetween(
      new Date(Math.max(since.getTime() + 15 * MINUTE_MS, now)),
      new Date(now + 15 * MINUTE_MS),
      BATCH
    );
    await this.send(soon, '15m');
  }

  private async send(bookings: HydratedDocument<IBooking>[], when: When): Promise<void> {
    if (bookings.length === 0) return;

    const titles = new Map<string, string>();
    for (const sessionId of new Set(bookings.map((b) => b.sessionId.toString()))) {
      const session = await this.sessions.findById(sessionId);
      if (session) titles.set(sessionId, session.title);
    }

    for (const b of bookings) {
      const sessionId = b.sessionId.toString();
      const title = titles.get(sessionId);
      if (!title) continue;

      const content = reminder(title, when);
      const meta = { bookingId: b.id, sessionId, startAt: b.startAt.toISOString() };
      const slot = `${sessionId}:${b.startAt.getTime()}`;

      await this.notifications.notify({
        userId: b.studentId.toString(),
        type: NotificationType.SESSION_REMINDER,
        ...content,
        meta,
        dedupeKey: `reminder:${when}:${b.id}:student`,
      });
      // one reminder per slot for the instructor, however many students booked it
      await this.notifications.notify({
        userId: b.instructorId.toString(),
        type: NotificationType.SESSION_REMINDER,
        ...content,
        meta,
        dedupeKey: `reminder:${when}:${slot}:instructor`,
      });
    }
  }
}
