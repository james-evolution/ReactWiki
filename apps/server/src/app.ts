import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { wikisRouter } from './routes/wikis.js';
import { pagesRouter } from './routes/pages.js';
import { searchRouter } from './routes/search.js';
import { assetsRouter } from './routes/assets.js';
import { gitRouter } from './routes/git.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(cors({ origin: env.CLIENT_ORIGIN }));
  app.use(express.json());

  app.get('/health', (_req, res) => res.json({ ok: true }));

  app.use('/api', wikisRouter);
  app.use('/api', pagesRouter);
  app.use('/api', searchRouter);
  app.use('/api', assetsRouter);
  app.use('/api', gitRouter);

  app.use(errorHandler);

  return app;
}
