import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../common/errors/ApiError';
import type { Role } from '../constants';

/** Role-based access. Use after `authenticate`. */
export const authorize =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw ApiError.unauthorized();
    if (!roles.includes(req.user.role)) throw ApiError.forbidden();
    next();
  };
