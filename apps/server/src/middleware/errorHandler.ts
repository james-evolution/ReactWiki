import type { ErrorRequestHandler } from 'express';
import type { SaveConflictResponse } from '@engineering-portal/shared';
import { ConflictError, NotFoundError, BadRequestError } from '../errors.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ConflictError) {
    const body: SaveConflictResponse = {
      error: 'CONFLICT',
      message: err.message,
      current: err.current,
    };
    res.status(409).json(body);
    return;
  }

  if (err instanceof NotFoundError) {
    res.status(404).json({ error: 'NOT_FOUND', message: err.message });
    return;
  }

  if (err instanceof BadRequestError) {
    res.status(400).json({ error: 'BAD_REQUEST', message: err.message });
    return;
  }

  console.error(err);
  res.status(500).json({ error: 'INTERNAL', message: 'Something went wrong.' });
};
