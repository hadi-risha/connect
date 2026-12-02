import cron from 'node-cron';
import { logger } from '../common/utils/logger';
import type { IBookingService } from '../services/interfaces/IBookingService';
import type { ICallService } from '../services/interfaces/ICallService';
import type { IReminderService } from '../services/interfaces/IReminderService';

const STARTUP_LOOKBACK_MS = 2 * 60 * 60 * 1000;

/**
 * Runs every minute:
 *  - frees seats held by bookings that were never paid
 *  - marks finished sessions as completed and settles attendance
 *  - sends session reminders (24 hours and 15 minutes before)
 *
 * It also runs once at startup. A free-tier server can sleep, so the first run looks back two
 * hours to catch up on anything that came due while it was away.
 */
export function startScheduler(deps: {
  bookings: IBookingService;
  reminders: IReminderService;
  calls: ICallService;
}) {
  let running = false;
  let lastReminderCheck = new Date(Date.now() - STARTUP_LOOKBACK_MS);

  const sweep = async () => {
    if (running) return; // never let two sweeps overlap
    running = true;
    try {
      // first count everyone's time in calls, so attendance is right when sessions complete
      await deps.calls.flushAttendance();
      const released = await deps.bookings.expireStaleHolds();
      const completed = await deps.bookings.completeFinished();
      if (released || completed) {
        logger.info(
          `Maintenance: ${released} unpaid holds released, ${completed} sessions completed`
        );
      }

      const checkedAt = new Date();
      await deps.reminders.sendDueReminders(lastReminderCheck);
      lastReminderCheck = checkedAt; // only moves forward when the check worked
    } catch (err) {
      logger.error('Scheduled job failed', err);
    } finally {
      running = false;
    }
  };

  void sweep();
  const task = cron.schedule('* * * * *', () => void sweep());
  return () => void task.stop();
}
