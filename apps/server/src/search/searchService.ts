import path from 'node:path';
import FlexSearch from 'flexsearch';
import type { SearchResult } from '@engineering-portal/shared';
import { listWikis, getWikiTree } from '../content/tree.js';
import { gitRepository } from '../git/repository.js';
import { parsePage } from '../content/frontmatter.js';

interface IndexedDoc {
  id: string;
  wiki: string;
  wikiTitle: string;
  category: string;
  categoryTitle: string;
  page: string;
  pageTitle: string;
  path: string;
  title: string;
  content: string;
}

function createIndex() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new (FlexSearch as any).Document({
    document: {
      id: 'id',
      index: ['title', 'content'],
      store: true,
    },
    tokenize: 'forward',
    context: true,
  });
}

function buildSnippet(content: string, query: string, radius = 90): string {
  const plain = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>[\]!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const lowerPlain = plain.toLowerCase();
  const firstTerm = query.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  const idx = firstTerm ? lowerPlain.indexOf(firstTerm) : -1;

  if (idx === -1) {
    const head = plain.slice(0, radius * 2);
    return plain.length > radius * 2 ? `${head}…` : head;
  }

  const start = Math.max(0, idx - radius);
  const end = Math.min(plain.length, idx + firstTerm.length + radius);
  return `${start > 0 ? '…' : ''}${plain.slice(start, end)}${end < plain.length ? '…' : ''}`;
}

/**
 * Full-text search over the wiki content, built server-side (FlexSearch, in-memory) rather than
 * shipped to the browser as a static index. This is the piece meant to beat MkDocs's default
 * client-side lunr search: fuzzy/forward tokenized matching that scales with corpus size.
 * Rebuilt wholesale on startup and after any content mutation; that's cheap enough for a wiki-sized
 * corpus and avoids incremental-index bookkeeping.
 */
class SearchService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private index: any = createIndex();
  private ready = false;

  async build(): Promise<void> {
    const nextIndex = createIndex();
    const wikis = await listWikis();

    for (const wiki of wikis) {
      const tree = await getWikiTree(wiki.slug);
      for (const category of tree.categories) {
        for (const page of category.pages) {
          const repoRelPath = path.join(wiki.slug, page.path);
          const raw = await gitRepository.readFile(repoRelPath);
          const { content } = parsePage(raw);
          const doc: IndexedDoc = {
            id: `${wiki.slug}/${page.path}`,
            wiki: wiki.slug,
            wikiTitle: wiki.title,
            category: category.slug,
            categoryTitle: category.title,
            page: page.slug,
            pageTitle: page.title,
            path: page.path,
            title: page.title,
            content,
          };
          nextIndex.add(doc);
        }
      }
    }

    this.index = nextIndex;
    this.ready = true;
  }

  async reindex(): Promise<void> {
    await this.build();
  }

  search(query: string, options: { limit?: number; wiki?: string } = {}): SearchResult[] {
    const { limit = 20, wiki } = options;
    if (!this.ready || !query.trim()) return [];

    // Scoping to one wiki happens by filtering matches after the fact rather than a native
    // FlexSearch filter, so ask it for a larger raw candidate pool first — otherwise it could
    // truncate to `limit` matches across every wiki before we ever get to filter by wiki, and
    // under-return even when the target wiki genuinely has `limit` matches of its own.
    const rawResults = this.index.search(query, {
      limit: wiki ? Math.max(limit * 5, 50) : limit,
      enrich: true,
    }) as Array<{ field: string; result: Array<{ id: string; doc: IndexedDoc }> }>;

    const byId = new Map<string, IndexedDoc>();
    for (const fieldResult of rawResults) {
      for (const entry of fieldResult.result) {
        if (!byId.has(entry.id)) {
          byId.set(entry.id, entry.doc);
        }
      }
    }

    let docs = Array.from(byId.values());
    if (wiki) {
      docs = docs.filter((doc) => doc.wiki === wiki);
    }

    return docs
      .slice(0, limit)
      .map((doc) => ({
        wiki: doc.wiki,
        wikiTitle: doc.wikiTitle,
        category: doc.category,
        categoryTitle: doc.categoryTitle,
        page: doc.page,
        pageTitle: doc.pageTitle,
        path: doc.path,
        snippet: buildSnippet(doc.content, query),
        score: 1,
      }));
  }
}

export const searchService = new SearchService();
