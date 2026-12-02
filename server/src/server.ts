import http from 'http';
import { env } from './config/env';
import { createApp } from './app';
import { container } from './container';
import { startScheduler } from './jobs/scheduler';
import { initSocketServer } from './sockets';
import { seedAdmin } from './database/seedAdmin';
import { connectDatabase, disconnectDatabase } from './database/mongoose';
import { logger } from './common/utils/logger';

async function bootstrap() {
  await connectDatabase();
  await seedAdmin(container.userRepository);

  const stopMaintenance = startScheduler({
    bookings: container.bookingService,
    reminders: container.reminderService,
    calls: container.callService,
  });

  const app = createApp();
  const server = http.createServer(app);
  const io = initSocketServer(server, {
    gateway: container.gateway,
    messages: container.messageService,
    calls: container.callService,
    users: container.userRepository,
    conversations: container.conversationRepository,
  });

  server.listen(env.PORT, () => {
    logger.info(`Server running on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    stopMaintenance();
    void io.close();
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
