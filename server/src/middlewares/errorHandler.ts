import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';
import { StatusCodes } from '../constants';
import { isProd } from '../config/env';
import type { ApiErrorBody } from '../interfaces/api.interface';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

// Express only treats a handler as an error handler when it has 4 arguments.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const body: ApiErrorBody = {
      success: false,
      message: 'Please check the highlighted fields',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    };
    return res.status(StatusCodes.UNPROCESSABLE).json(body);
  }

  if (err instanceof ApiError) {
    const body: ApiErrorBody = {
      success: false,
      message: err.message,
      code: err.code,
      details: err.details,
    };
    return res.status(err.statusCode).json(body);
  }

  logger.error(err);
  const body: ApiErrorBody = {
    success: false,
    message: isProd ? 'Something went wrong on our side' : String((err as Error)?.message),
    code: 'INTERNAL_ERROR',
  };
  return res.status(StatusCodes.INTERNAL_ERROR).json(body);
}
