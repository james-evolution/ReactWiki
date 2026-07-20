import type {
  WikiSummary,
  WikiTree,
  PageContent,
  SavePageRequest,
  CreatePageRequest,
  CreateCategoryRequest,
  CreateWikiRequest,
  MovePageRequest,
  RenameCategoryRequest,
  SearchResponse,
} from '@engineering-portal/shared';
import { apiRequest, API_BASE_URL } from './client';

export const wikiApi = {
  list: () => apiRequest<WikiSummary[]>('/api/wikis'),

  create: (body: CreateWikiRequest) =>
    apiRequest<WikiSummary>('/api/wikis', { method: 'POST', body: JSON.stringify(body) }),

  tree: (wiki: string) => apiRequest<WikiTree>(`/api/wikis/${encodeURIComponent(wiki)}/tree`),

  deleteWiki: (wiki: string) =>
    apiRequest<void>(`/api/wikis/${encodeURIComponent(wiki)}`, { method: 'DELETE' }),

  createCategory: (wiki: string, body: CreateCategoryRequest) =>
    apiRequest<{ ok: true }>(`/api/wikis/${encodeURIComponent(wiki)}/categories`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getPage: (wiki: string, path: string) =>
    apiRequest<PageContent>(
      `/api/wikis/${encodeURIComponent(wiki)}/pages?path=${encodeURIComponent(path)}`,
    ),

  savePage: (wiki: string, path: string, body: SavePageRequest) =>
    apiRequest<PageContent>(
      `/api/wikis/${encodeURIComponent(wiki)}/pages?path=${encodeURIComponent(path)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  createPage: (wiki: string, body: CreatePageRequest) =>
    apiRequest<PageContent>(`/api/wikis/${encodeURIComponent(wiki)}/pages`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deletePage: (wiki: string, path: string) =>
    apiRequest<void>(
      `/api/wikis/${encodeURIComponent(wiki)}/pages?path=${encodeURIComponent(path)}`,
      { method: 'DELETE' },
    ),

  movePage: (wiki: string, path: string, body: MovePageRequest) =>
    apiRequest<PageContent>(
      `/api/wikis/${encodeURIComponent(wiki)}/pages?path=${encodeURIComponent(path)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
    ),

  renameCategory: (wiki: string, category: string, body: RenameCategoryRequest) =>
    apiRequest<{ ok: true }>(
      `/api/wikis/${encodeURIComponent(wiki)}/categories/${encodeURIComponent(category)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
    ),

  deleteCategory: (wiki: string, category: string) =>
    apiRequest<void>(
      `/api/wikis/${encodeURIComponent(wiki)}/categories/${encodeURIComponent(category)}`,
      { method: 'DELETE' },
    ),

  search: (q: string, wiki?: string) =>
    apiRequest<SearchResponse>(
      `/api/search?q=${encodeURIComponent(q)}${wiki ? `&wiki=${encodeURIComponent(wiki)}` : ''}`,
    ),
};

export function assetUrl(wiki: string, path: string): string {
  return `${API_BASE_URL}/api/assets/${encodeURIComponent(wiki)}?path=${encodeURIComponent(path)}`;
}
