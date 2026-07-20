import type { Request } from 'express';
import { BadRequestError } from '../errors.js';

// req.params values are always strings once a route matches, but noUncheckedIndexedAccess
// widens Express's ParamsDictionary index signature to `string | undefined`; this narrows it back.
export function requireWikiParam(req: Request): string {
  const wiki = req.params.wiki;
  if (!wiki) {
    throw new BadRequestError('Route parameter "wiki" is required.');
  }
  return wiki;
}

export function requireCategoryParam(req: Request): string {
  const category = req.params.category;
  if (!category) {
    throw new BadRequestError('Route parameter "category" is required.');
  }
  return category;
}

export function requirePathQuery(req: Request): string {
  const value = req.query.path;
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestError('Query parameter "path" is required.');
  }
  return value;
}
