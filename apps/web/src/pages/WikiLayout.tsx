import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ProgressSpinner } from 'primereact/progressspinner';
import { Message } from 'primereact/message';
import { Splitter, SplitterPanel } from 'primereact/splitter';
import { wikiApi } from '../api/wikis';
import { Sidebar } from '../components/layout/Sidebar';
import { setCurrentWiki } from '../lib/currentWiki';

export interface WikiOutletContext {
  wiki: string;
}

const SIDEBAR_SIZE_STORAGE_KEY = 'engineering-portal-sidebar-size';
const DEFAULT_SIDEBAR_SIZE = 20;

function readSavedSidebarSize(): number {
  const saved = Number(localStorage.getItem(SIDEBAR_SIZE_STORAGE_KEY));
  return Number.isFinite(saved) && saved > 0 ? saved : DEFAULT_SIDEBAR_SIZE;
}

export function WikiLayout() {
  const { wiki } = useParams<{ wiki: string }>();

  // Lets SearchBox (in AppShell, outside this route's Outlet-provided context) know which wiki
  // is currently selected, so it can scope search to it. See lib/currentWiki.ts.
  useEffect(() => {
    setCurrentWiki(wiki ?? null);
    return () => setCurrentWiki(null);
  }, [wiki]);

  const {
    data: tree,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['tree', wiki],
    queryFn: () => wikiApi.tree(wiki!),
    enabled: Boolean(wiki),
  });

  if (!wiki) return null;

  if (isLoading) {
    return (
      <div className="p-4">
        <ProgressSpinner style={{ width: '2.5rem', height: '2.5rem' }} />
      </div>
    );
  }

  if (isError || !tree) {
    return (
      <div className="p-4">
        <Message severity="error" text={`Could not load wiki "${wiki}".`} />
      </div>
    );
  }

  const sidebarSize = readSavedSidebarSize();

  return (
    <Splitter
      style={{ minHeight: 'calc(100vh - 57px)' }}
      onResizeEnd={(e) => localStorage.setItem(SIDEBAR_SIZE_STORAGE_KEY, String(e.sizes[0]))}
    >
      <SplitterPanel size={sidebarSize} minSize={12} className="min-w-0">
        <Sidebar key={wiki} wiki={wiki} tree={tree} />
      </SplitterPanel>
      <SplitterPanel size={100 - sidebarSize} minSize={50} className="min-w-0">
        <Outlet context={{ wiki } satisfies WikiOutletContext} />
      </SplitterPanel>
    </Splitter>
  );
}
