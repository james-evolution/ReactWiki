import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import type { Express } from 'express';
import type { PageContent, SaveConflictResponse } from '@engineering-portal/shared';
import { createRemoteFixture } from './helpers/tempRepo.js';

let cleanupRemote: () => void;
let localPath: string;
let app: Express;

beforeAll(async () => {
  const fixture = createRemoteFixture();
  cleanupRemote = fixture.cleanup;
  localPath = fs.mkdtempSync(path.join(os.tmpdir(), 'eng-portal-local-'));

  // Set process.env *before* importing anything that loads ./config/env.js, so these values
  // win over whatever .env dotenv would otherwise load (dotenv never overrides existing vars).
  process.env.GIT_REMOTE_URL = fixture.remotePath;
  process.env.GIT_BRANCH = 'main';
  process.env.GIT_LOCAL_PATH = localPath;
  process.env.GIT_AUTHOR_NAME = 'Test Bot';
  process.env.GIT_AUTHOR_EMAIL = 'bot@example.com';
  process.env.GIT_TOKEN = '';
  process.env.GIT_USERNAME = 'git';
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  process.env.PORT = '0';

  const { gitRepository } = await import('../src/git/repository.js');
  const { searchService } = await import('../src/search/searchService.js');
  const { createApp } = await import('../src/app.js');

  await gitRepository.ensureReady();
  await searchService.build();
  app = createApp();
});

afterAll(() => {
  cleanupRemote();
  fs.rmSync(localPath, { recursive: true, force: true });
});

describe('wiki content API', () => {
  it('lists wikis found in the remote repo', async () => {
    const res = await request(app).get('/api/wikis');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { slug: 'platform', title: 'Platform Engineering', description: 'Platform team docs' },
    ]);
  });

  it('returns a wiki tree with categories and pages', async () => {
    const res = await request(app).get('/api/wikis/platform/tree');
    expect(res.status).toBe(200);
    expect(res.body.categories).toHaveLength(1);
    expect(res.body.categories[0]).toMatchObject({
      slug: 'onboarding',
      title: 'Onboarding',
    });
    expect(res.body.categories[0].pages).toEqual([
      expect.objectContaining({ slug: 'setup', title: 'Local Setup', path: 'onboarding/setup.md' }),
    ]);
  });

  it('404s for an unknown wiki', async () => {
    const res = await request(app).get('/api/wikis/does-not-exist/tree');
    expect(res.status).toBe(404);
  });

  it('reads a page and finds it via search', async () => {
    const page = await request(app)
      .get('/api/wikis/platform/pages')
      .query({ path: 'onboarding/setup.md' });
    expect(page.status).toBe(200);
    expect(page.body.content).toContain('npm install');
    expect(page.body.sha).toBeTruthy();

    const search = await request(app).get('/api/search').query({ q: 'npm' });
    expect(search.status).toBe(200);
    expect(search.body.results).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'onboarding/setup.md' })]),
    );
  });

  it('saves a page when baseSha matches, and rejects a stale save with a 409 conflict', async () => {
    const initial = (
      await request(app).get('/api/wikis/platform/pages').query({ path: 'onboarding/setup.md' })
    ).body as PageContent;

    const firstSave = await request(app)
      .put('/api/wikis/platform/pages')
      .query({ path: 'onboarding/setup.md' })
      .send({ content: 'First writer wins.\n', baseSha: initial.sha });

    expect(firstSave.status).toBe(200);
    const updated = firstSave.body as PageContent;
    expect(updated.content).toBe('First writer wins.\n');
    expect(updated.sha).not.toBe(initial.sha);

    // Second writer still has the *original* sha, so their save must be rejected, not merged
    // or silently overwritten, and must hand back the current remote version.
    const staleSave = await request(app)
      .put('/api/wikis/platform/pages')
      .query({ path: 'onboarding/setup.md' })
      .send({ content: 'Second writer, stale base.\n', baseSha: initial.sha });

    expect(staleSave.status).toBe(409);
    const conflict = staleSave.body as SaveConflictResponse;
    expect(conflict.error).toBe('CONFLICT');
    expect(conflict.current.sha).toBe(updated.sha);
    expect(conflict.current.content).toBe('First writer wins.\n');
  });

  it('creates a page with the title synthesized as the body H1 (no separate frontmatter title)', async () => {
    const created = await request(app).post('/api/wikis/platform/pages').send({
      category: 'onboarding',
      slug: 'access-requests',
      title: 'Access Requests',
      content: 'Request access via the portal.\n',
    });
    expect(created.status).toBe(201);
    expect(created.body.path).toBe('onboarding/access-requests.md');
    expect(created.body.title).toBe('Access Requests');
    expect(created.body.content).toBe('# Access Requests\n\nRequest access via the portal.\n');

    // Regression check for the double-title bug: the stored file has no frontmatter block at
    // all (nothing to duplicate the H1), since no order/description was given at creation.
    const rawFile = fs.readFileSync(
      path.join(localPath, 'platform', 'onboarding', 'access-requests.md'),
      'utf-8',
    );
    expect(rawFile).not.toMatch(/^---/);
    expect(rawFile.startsWith('# Access Requests')).toBe(true);

    const deleted = await request(app)
      .delete('/api/wikis/platform/pages')
      .query({ path: 'onboarding/access-requests.md' });
    expect(deleted.status).toBe(204);

    const afterDelete = await request(app)
      .get('/api/wikis/platform/pages')
      .query({ path: 'onboarding/access-requests.md' });
    expect(afterDelete.status).toBe(404);
  });

  it('renames a page in place via PATCH', async () => {
    await request(app).post('/api/wikis/platform/pages').send({
      category: 'onboarding',
      slug: 'rename-me',
      title: 'Rename Me',
      content: 'Original body.\n',
    });

    const renamed = await request(app)
      .patch('/api/wikis/platform/pages')
      .query({ path: 'onboarding/rename-me.md' })
      .send({ category: 'onboarding', slug: 'renamed', title: 'Renamed' });

    expect(renamed.status).toBe(200);
    expect(renamed.body.path).toBe('onboarding/renamed.md');
    expect(renamed.body.title).toBe('Renamed');
    // Renaming rewrites the body's H1 in place (there's no separate frontmatter title to touch).
    expect(renamed.body.content).toBe('# Renamed\n\nOriginal body.\n');

    const oldPath = await request(app)
      .get('/api/wikis/platform/pages')
      .query({ path: 'onboarding/rename-me.md' });
    expect(oldPath.status).toBe(404);
  });

  it('moves a page to a different category via PATCH', async () => {
    await request(app)
      .post('/api/wikis/platform/categories')
      .send({ slug: 'other', title: 'Other' });
    await request(app).post('/api/wikis/platform/pages').send({
      category: 'onboarding',
      slug: 'move-me',
      title: 'Move Me',
      content: 'Movable body.\n',
    });

    const moved = await request(app)
      .patch('/api/wikis/platform/pages')
      .query({ path: 'onboarding/move-me.md' })
      .send({ category: 'other', slug: 'move-me' });

    expect(moved.status).toBe(200);
    expect(moved.body.path).toBe('other/move-me.md');

    const gone = await request(app)
      .get('/api/wikis/platform/pages')
      .query({ path: 'onboarding/move-me.md' });
    expect(gone.status).toBe(404);
  });

  it('renames a category (slug and title) via PATCH', async () => {
    await request(app)
      .post('/api/wikis/platform/categories')
      .send({ slug: 'temp-cat', title: 'Temp Cat' });
    await request(app).post('/api/wikis/platform/pages').send({
      category: 'temp-cat',
      slug: 'inside',
      title: 'Inside',
      content: 'Body.\n',
    });

    const renamed = await request(app)
      .patch('/api/wikis/platform/categories/temp-cat')
      .send({ slug: 'renamed-cat', title: 'Renamed Cat' });
    expect(renamed.status).toBe(200);

    const tree = await request(app).get('/api/wikis/platform/tree');
    const category = tree.body.categories.find((c: { slug: string }) => c.slug === 'renamed-cat');
    expect(category).toBeTruthy();
    expect(category.title).toBe('Renamed Cat');
    expect(category.pages).toEqual([
      expect.objectContaining({ slug: 'inside', path: 'renamed-cat/inside.md' }),
    ]);
  });

  it('deletes a category and everything inside it', async () => {
    await request(app)
      .post('/api/wikis/platform/categories')
      .send({ slug: 'doomed', title: 'Doomed' });
    await request(app).post('/api/wikis/platform/pages').send({
      category: 'doomed',
      slug: 'page-1',
      title: 'Page 1',
      content: 'Body.\n',
    });

    const deleted = await request(app).delete('/api/wikis/platform/categories/doomed');
    expect(deleted.status).toBe(204);

    const tree = await request(app).get('/api/wikis/platform/tree');
    expect(tree.body.categories.find((c: { slug: string }) => c.slug === 'doomed')).toBeUndefined();
  });

  it('creates and deletes a whole wiki', async () => {
    const created = await request(app)
      .post('/api/wikis')
      .send({ slug: 'temp-wiki', title: 'Temp Wiki' });
    expect(created.status).toBe(201);

    const listedBefore = await request(app).get('/api/wikis');
    expect(listedBefore.body.some((w: { slug: string }) => w.slug === 'temp-wiki')).toBe(true);

    const deleted = await request(app).delete('/api/wikis/temp-wiki');
    expect(deleted.status).toBe(204);

    const listedAfter = await request(app).get('/api/wikis');
    expect(listedAfter.body.some((w: { slug: string }) => w.slug === 'temp-wiki')).toBe(false);

    const gone = await request(app).get('/api/wikis/temp-wiki/tree');
    expect(gone.status).toBe(404);
  });

  it('scopes search results to a single wiki when a wiki filter is given', async () => {
    // A distinctive term seeded fresh into both wikis, rather than relying on the original seed
    // content, since earlier tests in this file overwrite onboarding/setup.md's content.
    const term = 'frobnicator';

    await request(app).post('/api/wikis/platform/pages').send({
      category: 'onboarding',
      slug: 'scope-test',
      title: 'Scope Test',
      content: `Uses the ${term} tool.\n`,
    });

    await request(app).post('/api/wikis').send({ slug: 'second-wiki', title: 'Second Wiki' });
    await request(app)
      .post('/api/wikis/second-wiki/categories')
      .send({ slug: 'guides', title: 'Guides' });
    await request(app).post('/api/wikis/second-wiki/pages').send({
      category: 'guides',
      slug: 'setup',
      title: 'Setup',
      content: `Also uses the ${term} tool.\n`,
    });

    const unscoped = await request(app).get('/api/search').query({ q: term });
    const unscopedWikis = new Set(unscoped.body.results.map((r: { wiki: string }) => r.wiki));
    expect(unscopedWikis.has('platform')).toBe(true);
    expect(unscopedWikis.has('second-wiki')).toBe(true);

    const scopedToPlatform = await request(app)
      .get('/api/search')
      .query({ q: term, wiki: 'platform' });
    expect(scopedToPlatform.body.results.length).toBeGreaterThan(0);
    expect(
      scopedToPlatform.body.results.every((r: { wiki: string }) => r.wiki === 'platform'),
    ).toBe(true);

    const scopedToSecond = await request(app)
      .get('/api/search')
      .query({ q: term, wiki: 'second-wiki' });
    expect(scopedToSecond.body.results.length).toBeGreaterThan(0);
    expect(
      scopedToSecond.body.results.every((r: { wiki: string }) => r.wiki === 'second-wiki'),
    ).toBe(true);
  });
});
