import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AutoComplete, type AutoCompleteCompleteEvent } from 'primereact/autocomplete';
import type { SearchResult, WikiTree } from '@engineering-portal/shared';
import { wikiApi } from '../../api/wikis';
import { HighlightedText } from './HighlightedText';
import { subscribeCurrentWiki } from '../../lib/currentWiki';

const DEBOUNCE_MS = 200;

export function SearchBox() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  // Distinguishes "haven't searched yet" from "searched, found nothing" — both start as an
  // empty results array, but only the latter should trigger the "search all wikis" suggestion.
  const [searched, setSearched] = useState(false);
  const navigate = useNavigate();
  const debounceRef = useRef<number | undefined>(undefined);
  const queryClient = useQueryClient();

  // SearchBox lives in AppShell, a route level above :wiki, so useParams() here would never see
  // it (React Router only resolves it for whatever renders through the Outlet). WikiLayout
  // publishes it via lib/currentWiki.ts instead — undefined on the home page, the current wiki's
  // slug on any page inside one.
  const [wiki, setWiki] = useState<string | null>(null);
  useEffect(() => subscribeCurrentWiki(setWiki), []);

  // Reads WikiLayout's already-fetched tree straight from the query cache (no extra request)
  // just to get a display name for the placeholder; falls back gracefully if it's not cached yet.
  const wikiTitle = wiki ? queryClient.getQueryData<WikiTree>(['tree', wiki])?.wiki.title : undefined;
  const placeholder = wiki ? `Search ${wikiTitle ?? 'this wiki'}…` : 'Search all wikis…';

  const search = (event: AutoCompleteCompleteEvent) => {
    window.clearTimeout(debounceRef.current);
    const term = event.query;

    if (!term.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }

    debounceRef.current = window.setTimeout(() => {
      wikiApi
        .search(term, wiki ?? undefined)
        .then((res) => setResults(res.results))
        .catch(() => setResults([]))
        .finally(() => setSearched(true));
    }, DEBOUNCE_MS);
  };

  const clear = () => {
    window.clearTimeout(debounceRef.current);
    setQuery('');
    setResults([]);
    setSearched(false);
  };

  // The "no results here, try all wikis" suggestion re-runs the same query unscoped rather than
  // just linking to "/" and leaving the user to retype it.
  const searchAllWikis = () => {
    const term = query.trim();
    navigate('/');
    if (term) {
      wikiApi
        .search(term)
        .then((res) => setResults(res.results))
        .catch(() => setResults([]));
    }
  };

  const goToResult = (result: SearchResult) => {
    // The query rides along as ?highlight= so the destination page can glow every occurrence of
    // the search term in its rendered content, not just in this suggestions list.
    const highlightParam = query.trim() ? `?highlight=${encodeURIComponent(query.trim())}` : '';
    navigate(`/${result.wiki}/${result.category}/${result.page}${highlightParam}`);
    clear();
  };

  return (
    <div className="search-box-wrapper">
      <AutoComplete
        value={query}
        onChange={(event) => setQuery(typeof event.value === 'string' ? event.value : event.value.pageTitle)}
        suggestions={results}
        completeMethod={search}
        field="pageTitle"
        placeholder={placeholder}
        className="search-box"
        panelClassName="search-box-panel"
        scrollHeight="480px"
        // Without this, the whole overlay (including the "search all wikis" suggestion below)
        // stays hidden on zero results — AutoComplete only opens for showEmptyMessage || results.
        showEmptyMessage
        emptyMessage={wiki ? `No results in ${wikiTitle ?? 'this wiki'}.` : 'No results found.'}
        panelFooterTemplate={() =>
          wiki && searched && results.length === 0 ? (
            <div className="search-empty-suggestion">
              <button type="button" onClick={searchAllWikis}>
                Search all wikis instead
                <i className="pi pi-arrow-right" aria-hidden="true" />
              </button>
            </div>
          ) : null
        }
        itemTemplate={(item: SearchResult) => (
          <div className="search-result-item">
            <div className="search-result-path">
              <span>{item.wikiTitle}</span>
              <i className="pi pi-angle-right" aria-hidden="true" />
              <span>{item.categoryTitle}</span>
              <i className="pi pi-angle-right" aria-hidden="true" />
              <span className="search-result-page-title">
                <HighlightedText text={item.pageTitle} query={query} />
              </span>
            </div>
            <div className="search-result-snippet">
              <HighlightedText text={item.snippet} query={query} />
            </div>
          </div>
        )}
        onSelect={(event) => goToResult(event.value as SearchResult)}
      />
      {query && (
        <button
          type="button"
          className="search-box-clear"
          aria-label="Clear search"
          title="Clear search"
          onClick={clear}
        >
          <i className="pi pi-times" />
        </button>
      )}
    </div>
  );
}
