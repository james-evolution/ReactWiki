import fs from 'node:fs';
import path from 'node:path';
import type {
  PageContent,
  SavePageRequest,
  CreatePageRequest,
  CreateCategoryRequest,
  CreateWikiRequest,
  MovePageRequest,
  RenameCategoryRequest,
  WikiSummary,
} from '@engineering-portal/shared';
import { gitRepository } from '../git/repository.js';
import { parsePage, stringifyPage } from './frontmatter.js';
import { extractH1, setH1Title } from './heading.js';
import { assertValidSlug, resolveSafePath, humanize } from './paths.js';
import { ConflictError, NotFoundError, BadRequestError } from '../errors.js';

export { listWikis, listWikiSlugs, getWikiSummary, getWikiTree } from './tree.js';

/** Resolves a wiki-relative path to a repo-relative path, rejecting any attempt to escape the wiki's folder. */
function toRepoRelativePath(wikiSlug: string, relPath: string): string {
  assertValidSlug(wikiSlug, 'wiki');
  const wikiDir = path.join(gitRepository.localPath, wikiSlug);
  const absPath = resolveSafePath(wikiDir, relPath);
  return path.relative(gitRepository.localPath, absPath);
}

async function buildPageContent(
  wikiSlug: string,
  relPath: string,
  repoRelPath: string,
): Promise<PageContent> {
  const raw = await gitRepository.readFile(repoRelPath);
  const { title: frontmatterTitle, content } = parsePage(raw);
  const sha = await gitRepository.getFileSha(repoRelPath);
  const lastModified = await gitRepository.getLastRevision(repoRelPath);

  if (!sha) {
    throw new NotFoundError(`Page "${relPath}" in wiki "${wikiSlug}" has no committed revision yet.`);
  }

  return {
    wiki: wikiSlug,
    path: relPath.split(path.sep).join('/'),
    // Normalized on the body's first H1 as the title; frontmatter title (legacy content) and
    // the humanized filename are fallbacks only, in that order.
    title: extractH1(content) ?? frontmatterTitle ?? humanize(path.basename(relPath)),
    content,
    sha,
    lastModified,
  };
}

export async function getPage(wikiSlug: string, relPath: string): Promise<PageContent> {
  const repoRelPath = toRepoRelativePath(wikiSlug, relPath);
  if (!gitRepository.exists(repoRelPath)) {
    throw new NotFoundError(`Page "${relPath}" not found in wiki "${wikiSlug}".`);
  }
  return buildPageContent(wikiSlug, relPath, repoRelPath);
}

/**
 * Saves a page's content, but only if `request.baseSha` still matches the file's current
 * git blob sha. This is the optimistic-concurrency check: if someone else's edit landed on
 * the remote since the caller loaded the page, we reject with a ConflictError (mapped to a
 * 409 by the error middleware) instead of silently overwriting their change. `order`/`description`
 * frontmatter (if present) is preserved as-is; there's no frontmatter `title` to preserve since
 * the title lives in the body itself (its first H1), so editing the title means editing that line.
 */
export async function savePage(
  wikiSlug: string,
  relPath: string,
  request: SavePageRequest,
): Promise<PageContent> {
  const repoRelPath = toRepoRelativePath(wikiSlug, relPath);

  return gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (!gitRepository.exists(repoRelPath)) {
      throw new NotFoundError(`Page "${relPath}" not found in wiki "${wikiSlug}".`);
    }

    const currentSha = await gitRepository.getFileSha(repoRelPath);
    if (currentSha !== request.baseSha) {
      const current = await buildPageContent(wikiSlug, relPath, repoRelPath);
      throw new ConflictError(
        `"${current.title}" was updated by someone else since you started editing.`,
        current,
      );
    }

    const existingRaw = await gitRepository.readFile(repoRelPath);
    const { order, description } = parsePage(existingRaw);
    const nextRaw = stringifyPage(request.content, { order, description });

    await gitRepository.writeFile(repoRelPath, nextRaw);
    await gitRepository.commitAndPush([repoRelPath], `Update ${relPath} (${wikiSlug})`);

    return buildPageContent(wikiSlug, relPath, repoRelPath);
  });
}

/** `request.content` is the page body (no heading); the title becomes the body's first H1, synthesized here. */
export async function createPage(
  wikiSlug: string,
  request: CreatePageRequest,
): Promise<PageContent> {
  assertValidSlug(request.category, 'category');
  assertValidSlug(request.slug, 'page');

  const relPath = path.join(request.category, `${request.slug}.md`);
  const repoRelPath = toRepoRelativePath(wikiSlug, relPath);
  const categoryRepoRelPath = toRepoRelativePath(wikiSlug, request.category);

  return gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (!gitRepository.exists(categoryRepoRelPath)) {
      throw new NotFoundError(`Category "${request.category}" not found in wiki "${wikiSlug}".`);
    }
    if (gitRepository.exists(repoRelPath)) {
      throw new BadRequestError(`Page "${relPath}" already exists in wiki "${wikiSlug}".`);
    }

    const raw = setH1Title(request.content, request.title);
    await gitRepository.writeFile(repoRelPath, raw);
    await gitRepository.commitAndPush([repoRelPath], `Add ${relPath} (${wikiSlug})`);

    return buildPageContent(wikiSlug, relPath, repoRelPath);
  });
}

export async function deletePage(wikiSlug: string, relPath: string): Promise<void> {
  const repoRelPath = toRepoRelativePath(wikiSlug, relPath);

  await gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (!gitRepository.exists(repoRelPath)) {
      throw new NotFoundError(`Page "${relPath}" not found in wiki "${wikiSlug}".`);
    }

    await gitRepository.deleteFile(repoRelPath);
    await gitRepository.commitAndPush([repoRelPath], `Delete ${relPath} (${wikiSlug})`);
  });
}

/**
 * Renames and/or moves a page to a different category, and optionally retitles it, all as a
 * single commit (git mv stages the rename; a retitle, if any, rewrites the body's first H1 and
 * is staged on top of it before committing).
 */
export async function movePage(
  wikiSlug: string,
  relPath: string,
  destination: MovePageRequest,
): Promise<PageContent> {
  assertValidSlug(destination.category, 'category');
  assertValidSlug(destination.slug, 'page');

  const fromRepoRelPath = toRepoRelativePath(wikiSlug, relPath);
  const toRelPath = path.join(destination.category, `${destination.slug}.md`);
  const toRepoRelPath = toRepoRelativePath(wikiSlug, toRelPath);
  const destCategoryRepoRelPath = toRepoRelativePath(wikiSlug, destination.category);

  return gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (!gitRepository.exists(fromRepoRelPath)) {
      throw new NotFoundError(`Page "${relPath}" not found in wiki "${wikiSlug}".`);
    }
    if (!gitRepository.exists(destCategoryRepoRelPath)) {
      throw new NotFoundError(`Category "${destination.category}" not found in wiki "${wikiSlug}".`);
    }

    const pathChanged = fromRepoRelPath !== toRepoRelPath;
    if (pathChanged && gitRepository.exists(toRepoRelPath)) {
      throw new BadRequestError(`Page "${toRelPath}" already exists in wiki "${wikiSlug}".`);
    }

    if (!pathChanged && !destination.title) {
      return buildPageContent(wikiSlug, relPath, fromRepoRelPath);
    }

    if (pathChanged) {
      await gitRepository.movePath(fromRepoRelPath, toRepoRelPath);
    }

    if (destination.title) {
      const raw = await gitRepository.readFile(toRepoRelPath);
      const { content, order, description } = parsePage(raw);
      const retitled = setH1Title(content, destination.title);
      const nextRaw = stringifyPage(retitled, { order, description });
      await gitRepository.writeFile(toRepoRelPath, nextRaw);
      await gitRepository.stageAdd([toRepoRelPath]);
    }

    const message = pathChanged
      ? `Move ${relPath} to ${toRelPath} (${wikiSlug})`
      : `Rename "${destination.title}" (${wikiSlug})`;
    await gitRepository.commitStagedAndPush(message);

    return buildPageContent(wikiSlug, toRelPath, toRepoRelPath);
  });
}

export async function deleteCategory(wikiSlug: string, categorySlug: string): Promise<void> {
  assertValidSlug(categorySlug, 'category');
  const categoryRepoRelPath = toRepoRelativePath(wikiSlug, categorySlug);

  await gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (!gitRepository.exists(categoryRepoRelPath)) {
      throw new NotFoundError(`Category "${categorySlug}" not found in wiki "${wikiSlug}".`);
    }

    await gitRepository.deleteDir(categoryRepoRelPath);
    await gitRepository.commitAndPush(
      [categoryRepoRelPath],
      `Delete category ${categorySlug} (${wikiSlug})`,
    );
  });
}

/** Renames a category's slug (folder name) and/or its display title, as a single commit. */
export async function renameCategory(
  wikiSlug: string,
  categorySlug: string,
  request: RenameCategoryRequest,
): Promise<void> {
  assertValidSlug(request.slug, 'category');
  const fromRepoRelPath = toRepoRelativePath(wikiSlug, categorySlug);
  const toRepoRelPath = toRepoRelativePath(wikiSlug, request.slug);
  const slugChanged = categorySlug !== request.slug;

  await gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (!gitRepository.exists(fromRepoRelPath)) {
      throw new NotFoundError(`Category "${categorySlug}" not found in wiki "${wikiSlug}".`);
    }
    if (slugChanged && gitRepository.exists(toRepoRelPath)) {
      throw new BadRequestError(`Category "${request.slug}" already exists in wiki "${wikiSlug}".`);
    }

    if (!slugChanged && !request.title) {
      return;
    }

    if (slugChanged) {
      await gitRepository.movePath(fromRepoRelPath, toRepoRelPath);
    }

    if (request.title) {
      const metaRepoRelPath = path.join(toRepoRelPath, '_category.json');
      let order: number | undefined;
      if (gitRepository.exists(metaRepoRelPath)) {
        try {
          const raw = await gitRepository.readFile(metaRepoRelPath);
          order = (JSON.parse(raw) as { order?: number }).order;
        } catch {
          // Malformed existing meta, but we're overwriting it anyway, so just drop the order.
        }
      }
      const meta = `${JSON.stringify({ title: request.title, order }, null, 2)}\n`;
      await gitRepository.writeFile(metaRepoRelPath, meta);
      await gitRepository.stageAdd([metaRepoRelPath]);
    }

    const message = slugChanged
      ? `Rename category ${categorySlug} to ${request.slug} (${wikiSlug})`
      : `Update category ${categorySlug} (${wikiSlug})`;
    await gitRepository.commitStagedAndPush(message);
  });
}

export async function createCategory(wikiSlug: string, request: CreateCategoryRequest): Promise<void> {
  assertValidSlug(request.slug, 'category');
  const categoryRepoRelPath = toRepoRelativePath(wikiSlug, request.slug);
  const metaRepoRelPath = toRepoRelativePath(wikiSlug, path.join(request.slug, '_category.json'));

  await gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (!gitRepository.exists(wikiSlug)) {
      throw new NotFoundError(`Wiki "${wikiSlug}" not found.`);
    }
    if (gitRepository.exists(categoryRepoRelPath)) {
      throw new BadRequestError(`Category "${request.slug}" already exists in wiki "${wikiSlug}".`);
    }

    const meta = `${JSON.stringify({ title: request.title, order: request.order }, null, 2)}\n`;
    await gitRepository.writeFile(metaRepoRelPath, meta);
    await gitRepository.commitAndPush(
      [metaRepoRelPath],
      `Add category ${request.slug} (${wikiSlug})`,
    );
  });
}

export async function createWiki(request: CreateWikiRequest): Promise<WikiSummary> {
  assertValidSlug(request.slug, 'wiki');
  const indexRelPath = path.join(request.slug, 'index.md');

  return gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (gitRepository.exists(request.slug)) {
      throw new BadRequestError(`Wiki "${request.slug}" already exists.`);
    }

    const body = `# ${request.title}\n\n${request.description ?? ''}`.trimEnd().concat('\n');
    const raw = stringifyPage(body, { title: request.title, description: request.description });

    await gitRepository.writeFile(indexRelPath, raw);
    await gitRepository.commitAndPush([indexRelPath], `Add wiki ${request.slug}`);

    return { slug: request.slug, title: request.title, description: request.description };
  });
}

export async function deleteWiki(wikiSlug: string): Promise<void> {
  assertValidSlug(wikiSlug, 'wiki');

  await gitRepository.writeLock.run(async () => {
    await gitRepository.pull();

    if (!gitRepository.exists(wikiSlug)) {
      throw new NotFoundError(`Wiki "${wikiSlug}" not found.`);
    }

    await gitRepository.deleteDir(wikiSlug);
    await gitRepository.commitAndPush([wikiSlug], `Delete wiki ${wikiSlug}`);
  });
}

export function getAssetAbsolutePath(wikiSlug: string, relPath: string): string {
  assertValidSlug(wikiSlug, 'wiki');
  const wikiDir = path.join(gitRepository.localPath, wikiSlug);
  const absPath = resolveSafePath(wikiDir, relPath);

  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
    throw new NotFoundError(`Asset "${relPath}" not found in wiki "${wikiSlug}".`);
  }

  return absPath;
}
