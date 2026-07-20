import { useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { Button } from 'primereact/button';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PageContent } from '@engineering-portal/shared';
import { wikiApi } from '../../api/wikis';
import { showErrorToast, showSuccessToast } from '../../lib/toast';

interface Props {
  wiki: string;
  currentPath: string;
  currentCategory: string;
  currentSlug: string;
  currentTitle: string;
  onClose: () => void;
  onMoved: (page: PageContent) => void;
}

export function MovePageDialog({
  wiki,
  currentPath,
  currentCategory,
  currentSlug,
  currentTitle,
  onClose,
  onMoved,
}: Props) {
  const [category, setCategory] = useState(currentCategory);
  const [slug, setSlug] = useState(currentSlug);
  const [title, setTitle] = useState(currentTitle);
  const queryClient = useQueryClient();

  const { data: tree } = useQuery({
    queryKey: ['tree', wiki],
    queryFn: () => wikiApi.tree(wiki),
  });

  const mutation = useMutation({
    mutationFn: () =>
      wikiApi.movePage(wiki, currentPath, { category, slug, title: title || undefined }),
    onSuccess: async (page) => {
      await queryClient.invalidateQueries({ queryKey: ['tree', wiki] });
      queryClient.removeQueries({ queryKey: ['page', wiki, currentPath] });
      showSuccessToast('Page updated', `"${page.title}" was saved.`);
      onClose();
      onMoved(page);
    },
    onError: (err) => {
      showErrorToast('Failed to update page', err instanceof Error ? err.message : undefined);
    },
  });

  const categoryOptions = (tree?.categories ?? []).map((cat) => ({
    label: cat.title,
    value: cat.slug,
  }));

  return (
    <Dialog header="Rename / move page" visible onHide={onClose} modal style={{ width: '28rem' }}>
      <div className="flex flex-column gap-3">
        <label className="flex flex-column gap-1">
          <span>Category</span>
          <Dropdown
            value={category}
            options={categoryOptions}
            onChange={(e) => setCategory(e.value as string)}
          />
        </label>
        <label className="flex flex-column gap-1">
          <span>File name (slug)</span>
          <InputText value={slug} onChange={(e) => setSlug(e.target.value)} />
        </label>
        <label className="flex flex-column gap-1">
          <span>Page title</span>
          <InputText value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        {mutation.isError && (
          <small className="text-red-500">{(mutation.error as Error).message}</small>
        )}
        <div className="flex justify-content-end gap-2">
          <Button label="Cancel" text onClick={onClose} />
          <Button
            label="Save"
            disabled={!category || !slug}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          />
        </div>
      </div>
    </Dialog>
  );
}
