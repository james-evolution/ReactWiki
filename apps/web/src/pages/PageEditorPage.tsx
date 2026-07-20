import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Splitter, SplitterPanel } from 'primereact/splitter';
import { Button } from 'primereact/button';
import { SelectButton } from 'primereact/selectbutton';
import type { SaveConflictResponse } from '@engineering-portal/shared';
import { wikiApi } from '../api/wikis';
import { ApiError } from '../api/client';
import { showErrorToast, showSuccessToast } from '../lib/toast';
import { useTheme } from '../context/ThemeContext';
import { RawMarkdownEditor } from '../components/editor/RawMarkdownEditor';
import { WysiwygEditor } from '../components/editor/WysiwygEditor';
import { ConflictDialog } from '../components/editor/ConflictDialog';
import { MarkdownView } from '../components/markdown/MarkdownView';
import type { WikiOutletContext } from './WikiLayout';

type Mode = 'split' | 'wysiwyg';

const MODE_OPTIONS: Array<{ label: string; value: Mode }> = [
  { label: 'Split', value: 'split' },
  { label: 'WYSIWYG', value: 'wysiwyg' },
];

const AUTOSAVE_DEBOUNCE_MS = 500;

export function PageEditorPage() {
  const { wiki } = useOutletContext<WikiOutletContext>();
  const { category, page } = useParams<{ category: string; page: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { theme } = useTheme();

  const relPath = `${category}/${page}.md`;
  const draftKey = `engineering-portal-draft:${wiki}:${relPath}`;

  const { data: initialPage, isLoading } = useQuery({
    queryKey: ['page', wiki, relPath],
    queryFn: () => wikiApi.getPage(wiki, relPath),
    enabled: Boolean(wiki && category && page),
  });

  const [baseSha, setBaseSha] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [mode, setMode] = useState<Mode>('split');
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState<SaveConflictResponse | null>(null);
  const loadedForSha = useRef<string | null>(null);

  // Prefer a locally-saved draft over the fetched version, so reloading the tab (or coming back
  // after a conflict) never silently discards unsaved edits.
  useEffect(() => {
    if (!initialPage || loadedForSha.current === initialPage.sha) return;
    loadedForSha.current = initialPage.sha;
    const draft = localStorage.getItem(draftKey);
    setContent(draft ?? initialPage.content);
    setBaseSha(initialPage.sha);
  }, [initialPage, draftKey]);

  useEffect(() => {
    if (!initialPage) return;
    const timer = window.setTimeout(() => {
      if (content !== initialPage.content) {
        localStorage.setItem(draftKey, content);
      } else {
        localStorage.removeItem(draftKey);
      }
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [content, initialPage, draftKey]);

  const handleSave = useCallback(async () => {
    if (!wiki || baseSha === null) return;
    setSaving(true);
    try {
      const saved = await wikiApi.savePage(wiki, relPath, { content, baseSha });
      localStorage.removeItem(draftKey);
      queryClient.setQueryData(['page', wiki, relPath], saved);
      await queryClient.invalidateQueries({ queryKey: ['tree', wiki] });
      showSuccessToast('Saved', 'Pushed to the remote repo.');
      navigate(`/${wiki}/${category}/${page}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setConflict(err.body as SaveConflictResponse);
      } else {
        showErrorToast('Save failed', err instanceof Error ? err.message : undefined);
      }
    } finally {
      setSaving(false);
    }
  }, [wiki, relPath, content, baseSha, draftKey, navigate, category, page, queryClient]);

  if (isLoading || !initialPage) {
    return <div className="p-4">Loading…</div>;
  }

  return (
    <div className="p-3 flex flex-column" style={{ height: 'calc(100vh - 57px)' }}>
      {/* No separate title field, since the title is the content's first H1, edited in place below
          (in both Split and WYSIWYG mode), same as it's rendered everywhere else. */}
      <div className="flex justify-content-end align-items-center mb-2 gap-2 flex-wrap">
        <SelectButton
          value={mode}
          onChange={(e) => e.value && setMode(e.value as Mode)}
          options={MODE_OPTIONS}
        />
        <Button
          label="Cancel"
          severity="secondary"
          outlined
          onClick={() => navigate(`/${wiki}/${category}/${page}`)}
        />
        <Button
          label={saving ? 'Saving…' : 'Save'}
          icon="pi pi-save"
          loading={saving}
          onClick={handleSave}
        />
      </div>

      {conflict && (
        <ConflictDialog
          conflict={conflict}
          myDraft={content}
          onDismiss={() => setConflict(null)}
          onLoadLatest={() => {
            setContent(conflict.current.content);
            setBaseSha(conflict.current.sha);
            localStorage.removeItem(draftKey);
            queryClient.setQueryData(['page', wiki, relPath], conflict.current);
            setConflict(null);
          }}
        />
      )}

      <div className="flex-1 min-h-0">
        {mode === 'split' ? (
          <Splitter style={{ height: '100%' }}>
            <SplitterPanel className="p-2" size={50}>
              <RawMarkdownEditor value={content} onChange={setContent} dark={theme === 'dark'} />
            </SplitterPanel>
            <SplitterPanel className="p-2 overflow-auto" size={50}>
              <MarkdownView content={content} wiki={wiki} basePath={category ?? ''} />
            </SplitterPanel>
          </Splitter>
        ) : (
          <WysiwygEditor value={content} onChange={setContent} />
        )}
      </div>
    </div>
  );
}
