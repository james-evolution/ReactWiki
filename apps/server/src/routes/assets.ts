import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getAssetAbsolutePath } from '../content/wikiService.js';
import { BadRequestError } from '../errors.js';
import { requireWikiParam } from '../utils/params.js';

export const assetsRouter = Router();

assetsRouter.get('/assets/:wiki', requireAuth, (req, res, next) => {
  try {
    const relPath = req.query.path;
    if (typeof relPath !== 'string' || !relPath.trim()) {
      throw new BadRequestError('Query parameter "path" is required.');
    }
    const absPath = getAssetAbsolutePath(requireWikiParam(req), relPath);
    res.sendFile(absPath);
  } catch (err) {
    next(err);
  }
});
