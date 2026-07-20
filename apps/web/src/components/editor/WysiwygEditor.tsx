import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import { Markdown } from 'tiptap-markdown';
import { EditorToolbar } from './EditorToolbar';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

/**
 * WYSIWYG mode over the same markdown string the raw/split editor edits. tiptap-markdown
 * serializes ProseMirror's doc back to markdown on every update, so the file in git stays
 * plain markdown rather than a proprietary editor format. TipTap is headless, so the toolbar
 * (EditorToolbar) is what actually makes this usable as rich text editing.
 */
export function WysiwygEditor({ value, onChange }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false, autolink: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Markdown.configure({ html: false }),
    ],
    content: value,
    onUpdate: ({ editor: current }) => {
      onChange(current.storage.markdown.getMarkdown());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const currentMarkdown = editor.storage.markdown.getMarkdown();
    if (currentMarkdown !== value) {
      editor.commands.setContent(value, false);
    }
  }, [editor, value]);

  return (
    <div className="wysiwyg-editor-wrapper flex flex-column h-full">
      <EditorToolbar editor={editor} />
      <div className="wysiwyg-editor flex-1 overflow-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
