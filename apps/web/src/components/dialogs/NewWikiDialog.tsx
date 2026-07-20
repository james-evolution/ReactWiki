import { useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Button } from 'primereact/button';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { wikiApi } from '../../api/wikis';
import { showErrorToast, showSuccessToast } from '../../lib/toast';

interface Props {
  onClose: () => void;
}

export function NewWikiDialog({ onClose }: Props) {
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: () => wikiApi.create({ slug, title, description: description || undefined }),
    onSuccess: async (wiki) => {
      await queryClient.invalidateQueries({ queryKey: ['wikis'] });
      showSuccessToast('Wiki created', `"${wiki.title}" is ready.`);
      onClose();
      navigate(`/${wiki.slug}`);
    },
    onError: (err) => {
      showErrorToast('Failed to create wiki', err instanceof Error ? err.message : undefined);
    },
  });

  return (
    <Dialog header="New wiki" visible onHide={onClose} modal style={{ width: '28rem' }}>
      <div className="flex flex-column gap-3">
        <label className="flex flex-column gap-1">
          <span>Folder name (slug)</span>
          <InputText
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="platform-engineering"
          />
        </label>
        <label className="flex flex-column gap-1">
          <span>Display title</span>
          <InputText
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Platform Engineering"
          />
        </label>
        <label className="flex flex-column gap-1">
          <span>Description (optional)</span>
          <InputTextarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            autoResize
          />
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
