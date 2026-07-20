import type { PageContent } from '@engineering-portal/shared';

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadRequestError';
  }
}

/** Thrown when a save's baseSha no longer matches the remote's current sha for that file. */
export class ConflictError extends Error {
  current: PageContent;

  constructor(message: string, current: PageContent) {
    super(message);
    this.name = 'ConflictError';
    this.current = current;
  }
}
