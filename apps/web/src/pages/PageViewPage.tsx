import { useState } from 'react';
import { useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Message } from 'primereact/message';
import { SpeedDial } from 'primereact/speeddial';
import { confirmDialog } from 'primereact/confirmdialog';
import type { PageContent } from '@engineering-portal/shared';
import { wikiApi } from '../api/wikis';
import { showErrorToast, showSuccessToast } from '../lib/toast';
import { MarkdownView } from '../components/markdown/MarkdownView';
import { MovePageDialog } from '../components/dialogs/MovePageDialog';
import type { WikiOutletContext } from './WikiLayout';

export function PageViewPage() {
  const { wiki } = useOutletContext<WikiOutletContext>();
  const { category, page } = useParams<{ category: string; page: string }>();
  const relPath = `${category}/${page}.md`;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [moveOpen, setMoveOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const highlightQuery = searchParams.get('highlight') ?? undefined;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['page', wiki, relPath],
    queryFn: () => wikiApi.getPage(wiki, relPath),
    enabled: Boolean(category && page),
  });

  const deleteMutation = useMutation({
    mutationFn: () => wikiApi.deletePage(wiki, relPath),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tree', wiki] });
      queryClient.removeQueries({ queryKey: ['page', wiki, relPath] });
      showSuccessToast('Page deleted', data ? `"${data.title}" was removed.` : undefined);
      navigate(`/${wiki}`);
    },
    onError: (err) => {
      showErrorToast('Failed to delete page', err instanceof Error ? err.message : undefined);
    },
  });

  const confirmDelete = () => {
    if (!data) return;
    confirmDialog({
      header: 'Delete page',
      message: `Delete "${data.title}"? This removes the file from the repo and cannot be undone from here.`,
      icon: 'pi pi-exclamation-triangle',
      acceptClassName: 'p-button-danger',
      acceptLabel: 'Delete',
      accept: () => deleteMutation.mutate(),
    });
  };

  const handleMoved = (moved: PageContent) => {
    const [newCategory, newFile] = moved.path.split('/');
    const newSlug = newFile?.replace(/\.md$/, '');
    navigate(`/${wiki}/${newCategory}/${newSlug}`);
  };

  if (isLoading) return <div className="p-4">Loading…</div>;

  if (isError || !data) {
    return (
      <div className="p-4">
        <Message severity="error" text="This page could not be found." />
      </div>
    );
  }

  return (
    <div className="p-4" style={{ position: 'relative' }}>
      {/* Fans out from the top-right corner rather than a full circle, since a full circle needs open
          space in every direction, and "up"/"right" from here would run into the fixed app header
          and off the edge of the (resizable, possibly narrow) content panel. */}
      <SpeedDial
        model={[
          {
            label: 'Edit',
            icon: 'pi pi-pencil',
            command: () => navigate(`/${wiki}/${category}/${page}/edit`),
          },
          {
            label: 'Rename / Move',
            icon: 'pi pi-arrow-right-arrow-left',
            command: () => setMoveOpen(true),
          },
          {
            label: 'Delete',
            icon: 'pi pi-trash',
            command: confirmDelete,
          },
        ]}
        type="quarter-circle"
        direction="down-left"
        radius={80}
        showIcon="pi pi-ellipsis-h"
        hideIcon="pi pi-times"
        className="page-speed-dial"
        buttonClassName="p-button-text p-button-rounded"
        style={{ position: 'absolute', top: '1rem', right: '1rem' }}
      />

      <MarkdownView
        content={data.content}
        wiki={wiki}
        basePath={category ?? ''}
        highlightQuery={highlightQuery}
      />

      {data.lastModified && (
        <p className="mt-4" style={{ color: 'var(--app-text-secondary)', fontSize: '0.85rem' }}>
          Last updated by {data.lastModified.author} on{' '}
          {new Date(data.lastModified.date).toLocaleString()}
        </p>
      )}

      {moveOpen && category && page && (
        <MovePageDialog
          wiki={wiki}
          currentPath={relPath}
          currentCategory={category}
          currentSlug={page}
          currentTitle={data.title}
          onClose={() => setMoveOpen(false)}
          onMoved={handleMoved}
        />
      )}
    </div>
  );
}
