import { env } from '../config/env';
import { logger } from '../common/utils/logger';
import { AuthProvider, Role } from '../constants';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import { comparePassword, hashPassword } from '../utils/password';

/**
 * The admin credentials live in .env. On startup they are copied into the
 * database (password hashed), and from then on login checks the database.
 * Changing ADMIN_PASS in .env and restarting updates the stored hash.
 */
export async function seedAdmin(users: IUserRepository): Promise<void> {
  const existing = await users.findByEmailWithPassword(env.ADMIN_EMAIL);

  if (!existing) {
    await users.create({
      name: 'Admin',
      email: env.ADMIN_EMAIL,
      password: await hashPassword(env.ADMIN_PASS),
      role: Role.ADMIN,
      providers: [AuthProvider.LOCAL],
      isVerified: true,
      isBlocked: false,
      timezone: 'UTC',
    });
    logger.info('Admin account created');
    return;
  }

  if (existing.role !== Role.ADMIN) {
    logger.warn('ADMIN_EMAIL belongs to a non-admin user, admin was not seeded');
    return;
  }

  if (!existing.password || !(await comparePassword(env.ADMIN_PASS, existing.password))) {
    existing.password = await hashPassword(env.ADMIN_PASS);
    await existing.save();
    logger.info('Admin password updated from env');
  }
}
