import { useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { wikiApi } from '../../api/wikis';
import { showErrorToast, showSuccessToast } from '../../lib/toast';

interface Props {
  wiki: string;
  currentSlug: string;
  currentTitle: string;
  onClose: () => void;
  onRenamed: (newSlug: string) => void;
}

export function RenameCategoryDialog({
  wiki,
  currentSlug,
  currentTitle,
  onClose,
  onRenamed,
}: Props) {
  const [slug, setSlug] = useState(currentSlug);
  const [title, setTitle] = useState(currentTitle);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () =>
      wikiApi.renameCategory(wiki, currentSlug, { slug, title: title || undefined }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tree', wiki] });
      showSuccessToast('Category updated', `"${title}" was saved.`);
      onClose();
      onRenamed(slug);
    },
    onError: (err) => {
      showErrorToast('Failed to update category', err instanceof Error ? err.message : undefined);
    },
  });

  return (
    <Dialog header="Rename category" visible onHide={onClose} modal style={{ width: '28rem' }}>
      <div className="flex flex-column gap-3">
        <label className="flex flex-column gap-1">
          <span>Folder name (slug)</span>
          <InputText value={slug} onChange={(e) => setSlug(e.target.value)} />
        </label>
        <label className="flex flex-column gap-1">
          <span>Display title</span>
          <InputText value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        {mutation.isError && (
          <small className="text-red-500">{(mutation.error as Error).message}</small>
        )}
        <div className="flex justify-content-end gap-2">
          <Button label="Cancel" text onClick={onClose} />
          <Button
            label="Save"
            disabled={!slug}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          />
        </div>
      </div>
    </Dialog>
  );
}
