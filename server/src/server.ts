import http from 'http';
import { env } from './config/env';
import { createApp } from './app';
import { container } from './container';
import { startScheduler } from './jobs/scheduler';
import { seedAdmin } from './database/seedAdmin';
import { connectDatabase, disconnectDatabase } from './database/mongoose';
import { logger } from './common/utils/logger';

async function bootstrap() {
  await connectDatabase();
  await seedAdmin(container.userRepository);

  const stopMaintenance = startScheduler({
    bookings: container.bookingService,
    reminders: container.reminderService,
  });

  const app = createApp();
  const server = http.createServer(app);

  server.listen(env.PORT, () => {
    logger.info(`Server running on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    stopMaintenance();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});
