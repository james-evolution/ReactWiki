// Shared domain types + API DTOs used by both apps/server and apps/web.
// The repo's own folder structure is the source of truth: wiki = root folder,
// category = subfolder, page = markdown file. Slugs are just those folder/file
// names, so there is no separate id-mapping layer to keep in sync.

export interface WikiSummary {
  slug: string;
  title: string;
  description?: string;
}

export interface PageSummary {
  slug: string;
  title: string;
  /** Path to the page relative to the wiki root, e.g. "onboarding/setup.md". */
  path: string;
  order?: number;
}

export interface CategoryNode {
  slug: string;
  title: string;
  order?: number;
  pages: PageSummary[];
}

export interface WikiTree {
  wiki: WikiSummary;
  categories: CategoryNode[];
}

export interface PageRevisionInfo {
  commitSha: string;
  author: string;
  date: string;
  message: string;
}

export interface PageContent {
  wiki: string;
  /** Path to the page relative to the wiki root, e.g. "onboarding/setup.md". */
  path: string;
  /**
   * Normalized from the body's first H1 (falling back to legacy frontmatter `title`, then the
   * humanized filename). There's no separate title field to edit, editing the title means
   * editing that first `# Heading` line, which is part of `content` below.
   */
  title: string;
  content: string;
  /** Git blob SHA of the file at the currently-loaded revision. Used for optimistic concurrency. */
  sha: string;
  lastModified?: PageRevisionInfo;
}

export interface SaveConflictResponse {
  error: 'CONFLICT';
  message: string;
  /** The current remote version, so the client can show a diff / let the user compare. */
  current: PageContent;
}

export interface SavePageRequest {
  content: string;
  /** The sha the editor started from; the server rejects with 409 if it no longer matches. */
  baseSha: string;
}

export interface CreatePageRequest {
  category: string;
  /** Filename without extension; ".md" is appended server-side. */
  slug: string;
  /** Becomes the body's first H1 (synthesized server-side), the page's only title, not separate frontmatter. */
  title: string;
  /** Body content *below* the title, do not include a leading "# Title" heading here. */
  content: string;
}

export interface CreateCategoryRequest {
  slug: string;
  title: string;
  order?: number;
}

export interface CreateWikiRequest {
  slug: string;
  title: string;
  description?: string;
}

/**
 * The page's new location/identity. Same category + different slug = rename; different category
 * = move. `title`, if given, rewrites the body's first H1 (not a frontmatter field).
 */
export interface MovePageRequest {
  category: string;
  slug: string;
  title?: string;
}

export interface RenameCategoryRequest {
  slug: string;
  title?: string;
}

export interface SearchResult {
  wiki: string;
  wikiTitle: string;
  category: string;
  categoryTitle: string;
  page: string;
  pageTitle: string;
  /** Path relative to the wiki root, usable to build a route. */
  path: string;
  /** Short highlighted excerpt around the match. */
  snippet: string;
  score: number;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
}

export interface ApiErrorResponse {
  error: string;
  message: string;
}
