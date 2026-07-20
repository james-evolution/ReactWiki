import path from 'node:path';
import { BadRequestError } from '../errors.js';

const SLUG_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9._-]*[a-zA-Z0-9])?$/;

/** Validates a single path segment (wiki/category/page slug), no separators, no traversal. */
export function assertValidSlug(slug: string, label = 'slug'): void {
  if (!SLUG_PATTERN.test(slug)) {
    throw new BadRequestError(
      `Invalid ${label} "${slug}": use letters, numbers, dots, dashes, or underscores only.`,
    );
  }
}

/**
 * Resolves `relativePath` under `baseDir` and guarantees the result cannot escape `baseDir`
 * (blocks "..", absolute paths, etc.). Throws BadRequestError otherwise.
 */
export function resolveSafePath(baseDir: string, relativePath: string): string {
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, relativePath);
  const relative = path.relative(normalizedBase, resolved);

  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new BadRequestError(`Path "${relativePath}" escapes its parent directory.`);
  }

  return resolved;
}

/** Turns a slug like "local-setup" or "local_setup" into "Local Setup". */
export function humanize(slug: string): string {
  return slug
    .replace(/\.(md|markdown)$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
