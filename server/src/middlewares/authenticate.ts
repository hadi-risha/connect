import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../common/errors/ApiError';
import { StatusCodes } from '../constants';
import { container } from '../container';
import { verifyAccessToken } from '../utils/jwt';

/**
 * Checks the bearer token and that the account still exists and is not blocked.
 * The database check is what makes a block take effect straight away.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized();

  const payload = verifyAccessToken(header.slice(7));
  const user = await container.userRepository.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Please sign in again', 'USER_NOT_FOUND');
  if (user.isBlocked) {
    throw new ApiError(StatusCodes.FORBIDDEN, 'Your account has been blocked', 'ACCOUNT_BLOCKED');
  }

  // role comes from the database, not the token, so role changes apply immediately
  req.user = { id: user.id, role: user.role };
  next();
}
