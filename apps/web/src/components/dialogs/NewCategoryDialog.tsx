import { useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { wikiApi } from '../../api/wikis';
import { showErrorToast, showSuccessToast } from '../../lib/toast';

interface Props {
  wiki: string;
  onClose: () => void;
}

export function NewCategoryDialog({ wiki, onClose }: Props) {
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => wikiApi.createCategory(wiki, { slug, title }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tree', wiki] });
      showSuccessToast('Category created', `"${title}" was added.`);
      onClose();
    },
    onError: (err) => {
      showErrorToast('Failed to create category', err instanceof Error ? err.message : undefined);
    },
  });

  return (
    <Dialog header="New category" visible onHide={onClose} modal style={{ width: '28rem' }}>
      <div className="flex flex-column gap-3">
        <label className="flex flex-column gap-1">
          <span>Folder name (slug)</span>
          <InputText value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="onboarding" />
        </label>
        <label className="flex flex-column gap-1">
          <span>Display title</span>
          <InputText value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Onboarding" />
        </label>
        {mutation.isError && (
          <small className="text-red-500">{(mutation.error as Error).message}</small>
        )}
        <div className="flex justify-content-end gap-2">
          <Button label="Cancel" text onClick={onClose} />
          <Button
            label="Create"
            disabled={!slug || !title}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          />
        </div>
      </div>
    </Dialog>
  );
}
