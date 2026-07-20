import { Dialog } from 'primereact/dialog';
import { Button } from 'primereact/button';
import type { SaveConflictResponse } from '@engineering-portal/shared';

interface Props {
  conflict: SaveConflictResponse;
  myDraft: string;
  onDismiss: () => void;
  onLoadLatest: () => void;
}

export function ConflictDialog({ conflict, myDraft, onDismiss, onLoadLatest }: Props) {
  const handleCopyDraft = () => {
    void navigator.clipboard.writeText(myDraft);
  };

  return (
    <Dialog
      header="Someone else updated this page"
      visible
      onHide={onDismiss}
      modal
      style={{ width: '32rem' }}
    >
      <p>{conflict.message}</p>
      <p>
        Your in-progress changes are still in the editor and have <strong>not</strong> been
        discarded. Copy them out (or keep editing) before loading the latest version, since loading
        it will replace what&apos;s currently in the editor.
      </p>
      <div className="flex gap-2 justify-content-end mt-4">
        <Button label="Copy my draft" icon="pi pi-copy" outlined onClick={handleCopyDraft} />
        <Button label="Keep editing" severity="secondary" outlined onClick={onDismiss} />
        <Button label="Load latest version" icon="pi pi-refresh" onClick={onLoadLatest} />
      </div>
    </Dialog>
  );
}
