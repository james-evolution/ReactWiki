import { useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { wikiApi } from '../../api/wikis';
import { showErrorToast, showSuccessToast } from '../../lib/toast';

interface Props {
  wiki: string;
  category: string;
  onClose: () => void;
}

export function NewPageDialog({ wiki, category, onClose }: Props) {
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const mutation = useMutation({
    // content is the body *below* the title, since the server synthesizes the "# title" H1 itself,
    // so the title lives in exactly one place (the body) instead of also being duplicated here.
    mutationFn: () => wikiApi.createPage(wiki, { category, slug, title, content: '' }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tree', wiki] });
      showSuccessToast('Page created', `"${title}" was added.`);
      onClose();
      navigate(`/${wiki}/${category}/${slug}/edit`);
    },
    onError: (err) => {
      showErrorToast('Failed to create page', err instanceof Error ? err.message : undefined);
    },
  });

  return (
    <Dialog header="New page" visible onHide={onClose} modal style={{ width: '28rem' }}>
      <div className="flex flex-column gap-3">
        <label className="flex flex-column gap-1">
          <span>File name (slug)</span>
          <InputText value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="local-setup" />
        </label>
        <label className="flex flex-column gap-1">
          <span>Page title</span>
          <InputText value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Local Setup" />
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
