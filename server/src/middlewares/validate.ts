import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

/** Validates and replaces req.body. Zod errors are turned into a 422 by the error handler. */
export const validateBody =
  (schema: ZodType) => (req: Request, _res: Response, next: NextFunction) => {
    req.body = schema.parse(req.body);
    next();
  };

/** Validates route params such as :id. */
export const validateParams =
  (schema: ZodType) => (req: Request, _res: Response, next: NextFunction) => {
    schema.parse(req.params);
    next();
  };
