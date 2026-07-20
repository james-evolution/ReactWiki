import { useEffect, useRef, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { ConfirmDialog } from 'primereact/confirmdialog';
import { Toast } from 'primereact/toast';
import { SearchBox } from '../search/SearchBox';
import { ThemeToggle } from './ThemeToggle';
import { registerToastRef } from '../../lib/toast';
import { subscribeSidebarWidthPx } from '../../lib/layoutMetrics';

// Breathing room between the logo and the search box when there's no sidebar edge to line up
// with instead (the home page) — otherwise the absolutely-positioned search box would sit flush
// against it.
const LOGO_GAP_PX = 24;

export function AppShell() {
  const toastRef = useRef<Toast>(null);
  const headerRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLAnchorElement>(null);
  const [sidebarWidthPx, setSidebarWidthPx] = useState<number | null>(null);
  const [logoRightPx, setLogoRightPx] = useState(0);

  useEffect(() => {
    registerToastRef(toastRef);
  }, []);

  useEffect(() => subscribeSidebarWidthPx(setSidebarWidthPx), []);

  // The search box's `left` (below) is relative to the header's own padding-box edge, not the
  // viewport, since the header is its `position: relative` containing block. getBoundingClientRect()
  // is viewport-relative though, so the logo's rect has to be measured against the header's own
  // rect (not just its own width) to land in the same coordinate space - otherwise this comes up
  // short by exactly the header's left padding, which is what put the search box back at the
  // logo's own start position instead of past its end.
  useEffect(() => {
    const logoEl = logoRef.current;
    const headerEl = headerRef.current;
    if (!logoEl || !headerEl) return;

    const update = () => {
      setLogoRightPx(logoEl.getBoundingClientRect().right - headerEl.getBoundingClientRect().left);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(logoEl);
    return () => observer.disconnect();
  }, []);

  // On a wiki page, the sidebar's edge (comfortably clear of the logo already) wins. On the home
  // page (sidebarWidthPx is null, no edge to line up with), fall back to just clearing the logo.
  const searchLeftPx = Math.max(sidebarWidthPx ?? 0, logoRightPx + LOGO_GAP_PX);

  return (
    <div className="app-shell">
      {/* Mounted once so any component can report a create/edit/delete result via
          showSuccessToast()/showErrorToast() (see lib/toast.ts) without its own <Toast> + ref. */}
      <Toast ref={toastRef} />
      {/* Mounted once so any component can trigger a confirmation via the confirmDialog() function.
          rejectLabel here is a default for every confirmDialog() call in the app, so none of them
          fall back to PrimeReact's default "No" wording. */}
      <ConfirmDialog rejectLabel="Cancel" />
      <header
        ref={headerRef}
        className="app-header flex align-items-center px-4 py-2"
        style={{ position: 'relative' }}
      >
        <Link ref={logoRef} to="/" className="flex align-items-center gap-2 no-underline">
          <i className="pi pi-book text-xl" style={{ color: 'var(--app-accent)' }} />
          <span className="font-bold text-lg" style={{ color: 'var(--app-text)' }}>
            Engineering Portal
          </span>
        </Link>
        {/* Absolutely positioned (rather than centered) so its left edge can track the sidebar's
            live width, per lib/layoutMetrics.ts, and line up with where the page content starts
            instead of sitting in the middle of the header. */}
        <div
          className="flex align-items-center"
          style={{ position: 'absolute', left: searchLeftPx, top: 0, bottom: 0 }}
        >
          <SearchBox />
        </div>
        <div className="flex align-items-center" style={{ marginLeft: 'auto' }}>
          <ThemeToggle />
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
