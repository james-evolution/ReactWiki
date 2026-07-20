import path from 'node:path';
import type { Dirent } from 'node:fs';
import type { WikiSummary, WikiTree, CategoryNode, PageSummary } from '@engineering-portal/shared';
import { gitRepository } from '../git/repository.js';
import { parsePage } from './frontmatter.js';
import { extractH1 } from './heading.js';
import { humanize } from './paths.js';
import { NotFoundError } from '../errors.js';

const HIDDEN_PREFIX = /^[._]/;

function isVisibleDir(dirent: Dirent): boolean {
  return dirent.isDirectory() && !HIDDEN_PREFIX.test(dirent.name);
}

function byOrderThenTitle(a: { order?: number; title: string }, b: { order?: number; title: string }): number {
  const orderDiff = (a.order ?? Number.POSITIVE_INFINITY) - (b.order ?? Number.POSITIVE_INFINITY);
  return orderDiff !== 0 ? orderDiff : a.title.localeCompare(b.title);
}

export async function listWikiSlugs(): Promise<string[]> {
  const entries = await gitRepository.listDir('.');
  return entries
    .filter(isVisibleDir)
    .map((entry) => entry.name)
    .sort();
}

export async function getWikiSummary(slug: string): Promise<WikiSummary> {
  const indexPath = path.join(slug, 'index.md');
  if (gitRepository.exists(indexPath)) {
    const raw = await gitRepository.readFile(indexPath);
    const { title, description } = parsePage(raw);
    return { slug, title: title ?? humanize(slug), description };
  }
  return { slug, title: humanize(slug) };
}

export async function listWikis(): Promise<WikiSummary[]> {
  const slugs = await listWikiSlugs();
  return Promise.all(slugs.map(getWikiSummary));
}

async function getCategoryMeta(
  wikiSlug: string,
  categorySlug: string,
): Promise<{ title: string; order?: number }> {
  const metaPath = path.join(wikiSlug, categorySlug, '_category.json');
  if (gitRepository.exists(metaPath)) {
    try {
      const raw = await gitRepository.readFile(metaPath);
      const parsed = JSON.parse(raw) as { title?: string; order?: number };
      return { title: parsed.title ?? humanize(categorySlug), order: parsed.order };
    } catch {
      // Malformed _category.json, so fall back to the folder name rather than failing the whole tree.
    }
  }
  return { title: humanize(categorySlug) };
}

export async function getWikiTree(wikiSlug: string): Promise<WikiTree> {
  if (!gitRepository.exists(wikiSlug)) {
    throw new NotFoundError(`Wiki "${wikiSlug}" not found.`);
  }

  const wiki = await getWikiSummary(wikiSlug);
  const categoryDirs = (await gitRepository.listDir(wikiSlug)).filter(isVisibleDir);

  const categories: CategoryNode[] = await Promise.all(
    categoryDirs.map(async (dir) => {
      const meta = await getCategoryMeta(wikiSlug, dir.name);
      const pageFiles = (await gitRepository.listDir(path.join(wikiSlug, dir.name))).filter(
        (entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'),
      );

      const pages: PageSummary[] = await Promise.all(
        pageFiles.map(async (file) => {
          const relPath = path.join(dir.name, file.name);
          const raw = await gitRepository.readFile(path.join(wikiSlug, relPath));
          const { title: frontmatterTitle, order, content } = parsePage(raw);
          return {
            slug: file.name.replace(/\.md$/i, ''),
            title: extractH1(content) ?? frontmatterTitle ?? humanize(file.name),
            path: relPath.split(path.sep).join('/'),
            order,
          };
        }),
      );

      pages.sort(byOrderThenTitle);

      return { slug: dir.name, title: meta.title, order: meta.order, pages };
    }),
  );

  categories.sort(byOrderThenTitle);

  return { wiki, categories };
}
