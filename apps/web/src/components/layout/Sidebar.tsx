import { createRef, useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Accordion, AccordionTab } from 'primereact/accordion';
import { Button } from 'primereact/button';
import { ContextMenu } from 'primereact/contextmenu';
import { confirmDialog } from 'primereact/confirmdialog';
import type { CategoryNode, PageContent, PageSummary, WikiTree } from '@engineering-portal/shared';
import { wikiApi } from '../../api/wikis';
import { showErrorToast, showSuccessToast } from '../../lib/toast';
import { setSidebarWidthPx } from '../../lib/layoutMetrics';
import { NewPageDialog } from '../dialogs/NewPageDialog';
import { NewCategoryDialog } from '../dialogs/NewCategoryDialog';
import { RenameCategoryDialog } from '../dialogs/RenameCategoryDialog';
import { MovePageDialog } from '../dialogs/MovePageDialog';

interface Props {
  wiki: string;
  tree: WikiTree;
}

interface MovePageTarget {
  category: string;
  page: PageSummary;
}

export function Sidebar({ wiki, tree }: Props) {
  const { category, page } = useParams<{ category?: string; page?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const rootRef = useRef<HTMLElement>(null);

  // Publishes this sidebar's live rendered width so the header's search box can align its left
  // edge to where the content column starts, which moves as the (resizable) Splitter is dragged.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    // getBoundingClientRect (not entries[0].contentRect, which excludes this element's own
    // padding) so the reported width matches its actual rendered/visual right edge.
    const observer = new ResizeObserver(() => {
      setSidebarWidthPx(el.getBoundingClientRect().width);
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      setSidebarWidthPx(null);
    };
  }, []);

  // Tracked as "which categories are explicitly collapsed" (default: none) rather than "which
  // are expanded", since that makes "expanded by default" true for free, including categories
  // added after mount, and it's stable across reorders since it keys by slug instead of array index.
  const [collapsedSlugs, setCollapsedSlugs] = useState<Set<string>>(new Set());
  const activeIndex = tree.categories
    .map((cat, i) => (collapsedSlugs.has(cat.slug) ? -1 : i))
    .filter((i) => i !== -1);
  const allExpanded = collapsedSlugs.size === 0;

  const [newPageCategory, setNewPageCategory] = useState<string | null>(null);
  const [newCategoryOpen, setNewCategoryOpen] = useState(false);
  const [renameCategoryTarget, setRenameCategoryTarget] = useState<CategoryNode | null>(null);
  const [movePageTarget, setMovePageTarget] = useState<MovePageTarget | null>(null);

  // One ContextMenu ref per category (keyed by slug) and one per page (keyed by path, since a
  // slug alone isn't unique across categories). Can't call useRef per item inside the .map()s
  // below (the item counts can change between renders, which would violate the Rules of Hooks),
  // so a persistent Map, created lazily, sidesteps that without any hooks-in-a-loop issue.
  const categoryMenuRefs = useRef(new Map<string, RefObject<ContextMenu>>());
  function getCategoryMenuRef(slug: string): RefObject<ContextMenu> {
    let ref = categoryMenuRefs.current.get(slug);
    if (!ref) {
      ref = createRef<ContextMenu>();
      categoryMenuRefs.current.set(slug, ref);
    }
    return ref;
  }

  const pageMenuRefs = useRef(new Map<string, RefObject<ContextMenu>>());
  function getPageMenuRef(path: string): RefObject<ContextMenu> {
    let ref = pageMenuRefs.current.get(path);
    if (!ref) {
      ref = createRef<ContextMenu>();
      pageMenuRefs.current.set(path, ref);
    }
    return ref;
  }

  const deleteCategoryMutation = useMutation({
    mutationFn: (cat: CategoryNode) => wikiApi.deleteCategory(wiki, cat.slug),
    onSuccess: async (_data, cat) => {
      await queryClient.invalidateQueries({ queryKey: ['tree', wiki] });
      queryClient.removeQueries({
        predicate: (query) =>
          query.queryKey[0] === 'page' &&
          query.queryKey[1] === wiki &&
          typeof query.queryKey[2] === 'string' &&
          query.queryKey[2].startsWith(`${cat.slug}/`),
      });
      showSuccessToast('Category deleted', `"${cat.title}" was removed.`);
      if (category === cat.slug) {
        navigate(`/${wiki}`);
      }
    },
    onError: (err) => {
      showErrorToast('Failed to delete category', err instanceof Error ? err.message : undefined);
    },
  });

  const confirmDeleteCategory = (cat: CategoryNode) => {
    confirmDialog({
      header: 'Delete category',
      message: `Delete "${cat.title}" and all ${cat.pages.length} page(s) inside it? This cannot be undone from here.`,
      icon: 'pi pi-exclamation-triangle',
      acceptClassName: 'p-button-danger',
      acceptLabel: 'Delete',
      accept: () => deleteCategoryMutation.mutate(cat),
    });
  };

  const deletePageMutation = useMutation({
    mutationFn: (pageSummary: PageSummary) => wikiApi.deletePage(wiki, pageSummary.path),
    onSuccess: async (_data, pageSummary) => {
      await queryClient.invalidateQueries({ queryKey: ['tree', wiki] });
      queryClient.removeQueries({ queryKey: ['page', wiki, pageSummary.path] });
      showSuccessToast('Page deleted', `"${pageSummary.title}" was removed.`);
      if (page === pageSummary.slug) {
        navigate(`/${wiki}`);
      }
    },
    onError: (err) => {
      showErrorToast('Failed to delete page', err instanceof Error ? err.message : undefined);
    },
  });

  const confirmDeletePage = (pageSummary: PageSummary) => {
    confirmDialog({
      header: 'Delete page',
      message: `Delete "${pageSummary.title}"? This cannot be undone from here.`,
      icon: 'pi pi-exclamation-triangle',
      acceptClassName: 'p-button-danger',
      acceptLabel: 'Delete',
      accept: () => deletePageMutation.mutate(pageSummary),
    });
  };

  const handlePageMoved = (moved: PageContent) => {
    const [newCategory, newFile] = moved.path.split('/');
    const newSlug = newFile?.replace(/\.md$/, '');
    if (movePageTarget && category === movePageTarget.category && page === movePageTarget.page.slug) {
      navigate(`/${wiki}/${newCategory}/${newSlug}`);
    }
  };

  const allPages = tree.categories.flatMap((cat) => cat.pages.map((p) => ({ cat, page: p })));

  return (
    <nav ref={rootRef} className="sidebar p-3" style={{ width: '100%', height: '100%' }}>
      <div className="flex justify-content-between align-items-center mb-3 gap-2">
        <h3 className="m-0 sidebar-title">{tree.wiki.title}</h3>
        <div className="flex gap-1 flex-shrink-0">
          <Button
            icon={allExpanded ? 'pi pi-angle-double-up' : 'pi pi-angle-double-down'}
            text
            rounded
            className="sidebar-icon-btn"
            aria-label={allExpanded ? 'Collapse all categories' : 'Expand all categories'}
            title={allExpanded ? 'Collapse all categories' : 'Expand all categories'}
            onClick={() => setCollapsedSlugs(allExpanded ? new Set(tree.categories.map((c) => c.slug)) : new Set())}
          />
          <Button
            icon="pi pi-plus"
            text
            rounded
            className="sidebar-icon-btn"
            aria-label="New category"
            title="New category"
            onClick={() => setNewCategoryOpen(true)}
          />
        </div>
      </div>

      <Accordion
        multiple
        activeIndex={activeIndex}
        onTabChange={(e) => {
          const activeIdxs = new Set(e.index as number[]);
          setCollapsedSlugs(
            new Set(
              tree.categories.filter((_, i) => !activeIdxs.has(i)).map((cat) => cat.slug),
            ),
          );
        }}
      >
        {tree.categories.map((cat) => {
          const categoryMenuRef = getCategoryMenuRef(cat.slug);
          return (
            <AccordionTab
              key={cat.slug}
              header={
                <div className="category-header flex align-items-center justify-content-between w-full">
                  <span className="category-title">{cat.title}</span>
                  <span className="category-header-actions flex gap-1 flex-shrink-0">
                    <Button
                      icon="pi pi-trash"
                      text
                      rounded
                      severity="danger"
                      className="sidebar-icon-btn"
                      aria-label="Delete category"
                      title="Delete category"
                      onClick={(e) => {
                        e.stopPropagation();
                        confirmDeleteCategory(cat);
                      }}
                    />
                    <Button
                      icon="pi pi-pencil"
                      text
                      rounded
                      className="sidebar-icon-btn"
                      aria-label="Rename category"
                      title="Rename category"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenameCategoryTarget(cat);
                      }}
                    />
                    <Button
                      icon="pi pi-plus"
                      text
                      rounded
                      className="sidebar-icon-btn"
                      aria-label="New page"
                      title="New page"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNewPageCategory(cat.slug);
                      }}
                    />
                  </span>
                </div>
              }
              // headerAction targets PrimeReact's own <a> that fills the entire header row,
              // so attaching here (rather than to a node inside `header`) guarantees the whole row
              // is the right-click hit area, padding included, not just the title text.
              pt={{
                headerAction: {
                  onContextMenu: (e: MouseEvent<HTMLAnchorElement>) => {
                    e.preventDefault();
                    categoryMenuRef.current?.show(e);
                  },
                },
              }}
            >
              <ul className="list-none p-0 m-0 flex flex-column gap-1">
                {cat.pages.map((pageSummary) => (
                  <li key={pageSummary.slug}>
                    <NavLink
                      to={`/${wiki}/${cat.slug}/${pageSummary.slug}`}
                      className={({ isActive }) =>
                        `sidebar-page-link block p-2 border-round no-underline${isActive ? ' font-medium' : ''}`
                      }
                      style={({ isActive }) => ({
                        color: isActive ? 'var(--app-accent)' : 'var(--app-text)',
                        background: isActive ? 'var(--app-bg)' : 'transparent',
                      })}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        getPageMenuRef(pageSummary.path).current?.show(e);
                      }}
                    >
                      {pageSummary.title}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </AccordionTab>
          );
        })}
      </Accordion>

      {/* Rendered outside the Accordion (always mounted) rather than inside each AccordionTab's
          children, since collapsed tabs don't mount their content, so a menu nested in there would
          only exist in the DOM once its category had been expanded at least once. */}
      {tree.categories.map((cat) => (
        <ContextMenu
          key={cat.slug}
          model={[
            { label: 'Rename', icon: 'pi pi-pencil', command: () => setRenameCategoryTarget(cat) },
            { label: 'Delete', icon: 'pi pi-trash', command: () => confirmDeleteCategory(cat) },
          ]}
          ref={getCategoryMenuRef(cat.slug)}
          appendTo={document.body}
        />
      ))}

      {/* Same reasoning, and same three actions as the SpeedDial on the page view itself. */}
      {allPages.map(({ cat, page: pageSummary }) => (
        <ContextMenu
          key={pageSummary.path}
          model={[
            {
              label: 'Edit',
              icon: 'pi pi-pencil',
              command: () => navigate(`/${wiki}/${cat.slug}/${pageSummary.slug}/edit`),
            },
            {
              label: 'Rename / Move',
              icon: 'pi pi-arrow-right-arrow-left',
              command: () => setMovePageTarget({ category: cat.slug, page: pageSummary }),
            },
            {
              label: 'Delete',
              icon: 'pi pi-trash',
              command: () => confirmDeletePage(pageSummary),
            },
          ]}
          ref={getPageMenuRef(pageSummary.path)}
          appendTo={document.body}
        />
      ))}

      {newPageCategory && (
        <NewPageDialog
          wiki={wiki}
          category={newPageCategory}
          onClose={() => setNewPageCategory(null)}
        />
      )}
      {newCategoryOpen && <NewCategoryDialog wiki={wiki} onClose={() => setNewCategoryOpen(false)} />}
      {renameCategoryTarget && (
        <RenameCategoryDialog
          wiki={wiki}
          currentSlug={renameCategoryTarget.slug}
          currentTitle={renameCategoryTarget.title}
          onClose={() => setRenameCategoryTarget(null)}
          onRenamed={() => {
            if (category === renameCategoryTarget.slug) {
              navigate(`/${wiki}`);
            }
          }}
        />
      )}
      {movePageTarget && (
        <MovePageDialog
          wiki={wiki}
          currentPath={movePageTarget.page.path}
          currentCategory={movePageTarget.category}
          currentSlug={movePageTarget.page.slug}
          currentTitle={movePageTarget.page.title}
          onClose={() => setMovePageTarget(null)}
          onMoved={handlePageMoved}
        />
      )}
    </nav>
  );
}
