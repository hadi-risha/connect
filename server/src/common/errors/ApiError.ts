import { StatusCodes } from '../../constants';

export class ApiError extends Error {
  constructor(
    public readonly statusCode: StatusCodes,
    message: string,
    public readonly code?: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message: string, code?: string, details?: unknown) {
    return new ApiError(StatusCodes.BAD_REQUEST, message, code, details);
  }
  static unauthorized(message = 'Please sign in to continue', code?: string) {
    return new ApiError(StatusCodes.UNAUTHORIZED, message, code);
  }
  static forbidden(message = 'You do not have access to this', code?: string) {
    return new ApiError(StatusCodes.FORBIDDEN, message, code);
  }
  static notFound(message = 'Not found', code?: string) {
    return new ApiError(StatusCodes.NOT_FOUND, message, code);
  }
  static conflict(message: string, code?: string) {
    return new ApiError(StatusCodes.CONFLICT, message, code);
  }
}
