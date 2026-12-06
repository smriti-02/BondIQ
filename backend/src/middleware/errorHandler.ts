import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { BondValidationError, NumericalConvergenceError } from '@bondiq/engine';

export class HttpError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function extractErrorCode(err: unknown): string | number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const candidate = (err as { code?: unknown; cause?: { code?: unknown } }).code
    ?? (err as { cause?: { code?: unknown } }).cause?.code;
  if (typeof candidate === 'string' || typeof candidate === 'number') {
    return candidate;
  }
  return undefined;
}

function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://[REDACTED]@')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]');
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    });
    return;
  }

  if (err instanceof BondValidationError) {
    res.status(400).json({
      error: {
        code: err.code,
        message: err.message,
        field: err.field,
      },
    });
    return;
  }

  if (err instanceof NumericalConvergenceError) {
    res.status(422).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  const errorName = err instanceof Error ? err.name : typeof err;
  const errorCode = extractErrorCode(err);
  const rawMessage = err instanceof Error ? err.message : String(err);

  console.error('[errorHandler] Unexpected error', {
    method: req.method,
    path: req.path,
    errorName,
    ...(errorCode !== undefined ? { errorCode } : {}),
    errorMessage: sanitizeErrorMessage(rawMessage),
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected internal error occurred. Please try again later.',
    },
  });
}
