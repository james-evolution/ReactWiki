// Lets the sidebar (rendered under WikiLayout, a route sibling of AppShell's header) tell the
// header where its right edge currently is, so the search box can align to it. A resizable
// Splitter means this changes live as the user drags, and there's no ancestor/descendant
// relationship between the header and the sidebar to pass this through props, so it's a tiny
// pub/sub singleton instead, same spirit as lib/toast.ts.
type Listener = (widthPx: number | null) => void;

let currentSidebarWidthPx: number | null = null;
const listeners = new Set<Listener>();

export function setSidebarWidthPx(widthPx: number | null): void {
  currentSidebarWidthPx = widthPx;
  listeners.forEach((listener) => listener(widthPx));
}

export function subscribeSidebarWidthPx(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentSidebarWidthPx);
  return () => {
    listeners.delete(listener);
  };
}
