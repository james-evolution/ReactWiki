import { Router } from 'express';
import { gitRepository } from '../git/repository.js';
import { searchService } from '../search/searchService.js';
import { requireAuth, requireWriteAccess } from '../middleware/auth.js';

export const gitRouter = Router();

/** Manual stand-in for a future push webhook: pulls the latest remote content and reindexes search. */
gitRouter.post('/git/refresh', requireAuth, requireWriteAccess, async (_req, res, next) => {
  try {
    await gitRepository.writeLock.run(() => gitRepository.pull());
    await searchService.reindex();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
