import { Router } from 'express';
import type { SearchResponse } from '@engineering-portal/shared';
import { searchService } from '../search/searchService.js';
import { requireAuth } from '../middleware/auth.js';

export const searchRouter = Router();

searchRouter.get('/search', requireAuth, (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q : '';
  const wiki = typeof req.query.wiki === 'string' && req.query.wiki.trim() ? req.query.wiki : undefined;
  const body: SearchResponse = {
    query,
    results: searchService.search(query, { wiki }),
  };
  res.json(body);
});
