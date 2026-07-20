// WikiLayout is rendered through AppShell's <Outlet/>, which puts it (and useParams()'s ":wiki")
// one route-context level deeper than AppShell's own direct children, like the header's
// SearchBox — so "which wiki is currently selected" can't reach SearchBox via useParams() there,
// same boundary issue lib/layoutMetrics.ts works around for the sidebar's width.
type Listener = (wiki: string | null) => void;

let currentWiki: string | null = null;
const listeners = new Set<Listener>();

export function setCurrentWiki(wiki: string | null): void {
  currentWiki = wiki;
  listeners.forEach((listener) => listener(wiki));
}

export function subscribeCurrentWiki(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentWiki);
  return () => {
    listeners.delete(listener);
  };
}
