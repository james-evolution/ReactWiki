import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from 'primereact/card';
import { ContextMenu } from 'primereact/contextmenu';
import { confirmDialog } from 'primereact/confirmdialog';
import type { WikiSummary } from '@engineering-portal/shared';
import { wikiApi } from '../../api/wikis';
import { showErrorToast, showSuccessToast } from '../../lib/toast';

export function WikiCard({ wiki }: { wiki: WikiSummary }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const menuRef = useRef<ContextMenu>(null);

  const deleteMutation = useMutation({
    mutationFn: () => wikiApi.deleteWiki(wiki.slug),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['wikis'] });
      queryClient.removeQueries({
        predicate: (query) =>
          (query.queryKey[0] === 'tree' || query.queryKey[0] === 'page') &&
          query.queryKey[1] === wiki.slug,
      });
      showSuccessToast('Wiki deleted', `"${wiki.title}" was removed.`);
    },
    onError: (err) => {
      showErrorToast('Failed to delete wiki', err instanceof Error ? err.message : undefined);
    },
  });

  const confirmDelete = () => {
    confirmDialog({
      header: 'Delete wiki',
      message: `Delete "${wiki.title}" and everything inside it, every category and page? This cannot be undone from here.`,
      icon: 'pi pi-exclamation-triangle',
      acceptClassName: 'p-button-danger',
      acceptLabel: 'Delete',
      accept: () => deleteMutation.mutate(),
    });
  };

  return (
    <>
      <ContextMenu
        model={[{ label: 'Delete', icon: 'pi pi-trash', command: confirmDelete }]}
        ref={menuRef}
        appendTo={document.body}
      />
      <Card
        className="wiki-card"
        title={wiki.title}
        onClick={() => navigate(`/${wiki.slug}`)}
        onContextMenu={(event) => {
          event.preventDefault();
          menuRef.current?.show(event);
        }}
        role="link"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter') navigate(`/${wiki.slug}`);
        }}
      >
        <p className="m-0" style={{ color: 'var(--app-text-secondary)' }}>
          {wiki.description ?? 'No description yet.'}
        </p>
      </Card>
    </>
  );
}
