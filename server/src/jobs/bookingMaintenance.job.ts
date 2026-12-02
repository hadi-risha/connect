import cron from 'node-cron';
import { logger } from '../common/utils/logger';
import type { IBookingService } from '../services/interfaces/IBookingService';

/**
 * Runs every minute:
 *  - frees seats held by bookings that were never paid
 *  - marks finished sessions as completed and settles attendance
 *
 * It also runs once at startup, which catches up after the free-tier server has been asleep.
 */
export function startBookingMaintenance(bookings: IBookingService) {
  let running = false;

  const sweep = async () => {
    if (running) return; // never let two sweeps overlap
    running = true;
    try {
      const released = await bookings.expireStaleHolds();
      const completed = await bookings.completeFinished();
      if (released || completed) {
        logger.info(
          `Maintenance: ${released} unpaid holds released, ${completed} sessions completed`
        );
      }
    } catch (err) {
      logger.error('Booking maintenance failed', err);
    } finally {
      running = false;
    }
  };

  void sweep();
  const task = cron.schedule('* * * * *', () => void sweep());
  return () => void task.stop();
}
