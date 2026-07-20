import { Router } from 'express';
import { z } from 'zod';
import * as wikiService from '../content/wikiService.js';
import { requireAuth, requireWriteAccess } from '../middleware/auth.js';
import { searchService } from '../search/searchService.js';
import { requireWikiParam, requireCategoryParam } from '../utils/params.js';

export const wikisRouter = Router();

wikisRouter.get('/wikis', requireAuth, async (_req, res, next) => {
  try {
    res.json(await wikiService.listWikis());
  } catch (err) {
    next(err);
  }
});

const createWikiSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
});

wikisRouter.post('/wikis', requireAuth, requireWriteAccess, async (req, res, next) => {
  try {
    const body = createWikiSchema.parse(req.body);
    const wiki = await wikiService.createWiki(body);
    await searchService.reindex();
    res.status(201).json(wiki);
  } catch (err) {
    next(err);
  }
});

wikisRouter.get('/wikis/:wiki/tree', requireAuth, async (req, res, next) => {
  try {
    res.json(await wikiService.getWikiTree(requireWikiParam(req)));
  } catch (err) {
    next(err);
  }
});

wikisRouter.delete('/wikis/:wiki', requireAuth, requireWriteAccess, async (req, res, next) => {
  try {
    await wikiService.deleteWiki(requireWikiParam(req));
    await searchService.reindex();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

const createCategorySchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  order: z.number().optional(),
});

wikisRouter.post(
  '/wikis/:wiki/categories',
  requireAuth,
  requireWriteAccess,
  async (req, res, next) => {
    try {
      const body = createCategorySchema.parse(req.body);
      await wikiService.createCategory(requireWikiParam(req), body);
      await searchService.reindex();
      res.status(201).json({ ok: true });
    } catch (err) {
      next(err);
    }
  },
);

const renameCategorySchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1).optional(),
});

wikisRouter.patch(
  '/wikis/:wiki/categories/:category',
  requireAuth,
  requireWriteAccess,
  async (req, res, next) => {
    try {
      const body = renameCategorySchema.parse(req.body);
      await wikiService.renameCategory(requireWikiParam(req), requireCategoryParam(req), body);
      await searchService.reindex();
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  },
);

wikisRouter.delete(
  '/wikis/:wiki/categories/:category',
  requireAuth,
  requireWriteAccess,
  async (req, res, next) => {
    try {
      await wikiService.deleteCategory(requireWikiParam(req), requireCategoryParam(req));
      await searchService.reindex();
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
