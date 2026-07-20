import { Router } from 'express';
import { z } from 'zod';
import * as wikiService from '../content/wikiService.js';
import { requireAuth, requireWriteAccess } from '../middleware/auth.js';
import { searchService } from '../search/searchService.js';
import { requireWikiParam, requirePathQuery } from '../utils/params.js';

export const pagesRouter = Router();

pagesRouter.get('/wikis/:wiki/pages', requireAuth, async (req, res, next) => {
  try {
    const relPath = requirePathQuery(req);
    res.json(await wikiService.getPage(requireWikiParam(req), relPath));
  } catch (err) {
    next(err);
  }
});

const saveSchema = z.object({
  content: z.string(),
  baseSha: z.string(),
});

pagesRouter.put('/wikis/:wiki/pages', requireAuth, requireWriteAccess, async (req, res, next) => {
  try {
    const relPath = requirePathQuery(req);
    const body = saveSchema.parse(req.body);
    const page = await wikiService.savePage(requireWikiParam(req), relPath, body);
    await searchService.reindex();
    res.json(page);
  } catch (err) {
    next(err);
  }
});

const createSchema = z.object({
  category: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  content: z.string().default(''),
});

pagesRouter.post('/wikis/:wiki/pages', requireAuth, requireWriteAccess, async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const page = await wikiService.createPage(requireWikiParam(req), body);
    await searchService.reindex();
    res.status(201).json(page);
  } catch (err) {
    next(err);
  }
});

pagesRouter.delete('/wikis/:wiki/pages', requireAuth, requireWriteAccess, async (req, res, next) => {
  try {
    const relPath = requirePathQuery(req);
    await wikiService.deletePage(requireWikiParam(req), relPath);
    await searchService.reindex();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

const moveSchema = z.object({
  category: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1).optional(),
});

pagesRouter.patch('/wikis/:wiki/pages', requireAuth, requireWriteAccess, async (req, res, next) => {
  try {
    const relPath = requirePathQuery(req);
    const body = moveSchema.parse(req.body);
    const page = await wikiService.movePage(requireWikiParam(req), relPath, body);
    await searchService.reindex();
    res.json(page);
  } catch (err) {
    next(err);
  }
});
