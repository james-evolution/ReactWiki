import type { RequestHandler } from 'express';

/**
 * Placeholder for the deferred Azure AD auth phase. Both currently no-op so every request is
 * allowed through. Later: requireAuth will reject anyone outside the configured AD org
 * (AZURE_AD_ALLOWED_ORG_DOMAIN), and requireWriteAccess will additionally require membership in
 * one of AZURE_AD_WRITE_GROUP_IDS. Kept as route middleware now so wiring that in later doesn't
 * require touching route definitions, just these two functions.
 */
export const requireAuth: RequestHandler = (_req, _res, next) => next();

export const requireWriteAccess: RequestHandler = (_req, _res, next) => next();
