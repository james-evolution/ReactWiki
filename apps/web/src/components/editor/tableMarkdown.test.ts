import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import { Markdown } from 'tiptap-markdown';

// Verifies our actual installed versions of tiptap-markdown + the table extensions round-trip
// GFM tables correctly, before relying on that behavior for the WYSIWYG table toolbar button,
// tiptap-markdown doesn't document table support explicitly, so this is a real check, not an
// assumption.

let editor: Editor | undefined;

afterEach(() => {
  editor?.destroy();
  editor = undefined;
});

describe('WYSIWYG table <-> markdown round-trip', () => {
  it('parses a GFM table from markdown and serializes it back to GFM markdown', () => {
    const markdown = ['| A | B |', '| --- | --- |', '| 1 | 2 |'].join('\n');

    editor = new Editor({
      extensions: [
        StarterKit,
        Table,
        TableRow,
        TableHeader,
        TableCell,
        Markdown.configure({ html: false }),
      ],
      content: markdown,
    });

    expect(editor.getJSON().content?.some((node) => node.type === 'table')).toBe(true);

    const out = editor.storage.markdown.getMarkdown() as string;
    expect(out).toContain('| A | B |');
    expect(out).toMatch(/\|\s*-+\s*\|\s*-+\s*\|/);
    expect(out).toContain('| 1 | 2 |');
  });

  it('serializes a table inserted via the insertTable command to GFM markdown', () => {
    editor = new Editor({
      extensions: [
        StarterKit,
        Table.configure({ resizable: false }),
        TableRow,
        TableHeader,
        TableCell,
        Markdown.configure({ html: false }),
      ],
      content: '<p></p>',
    });

    editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: true });

    const out = editor.storage.markdown.getMarkdown() as string;
    expect(out).toContain('|');
    expect(out).toMatch(/\|\s*-+\s*\|/);
  });
});
