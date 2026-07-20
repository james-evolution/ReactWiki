import type { CSSProperties, ReactNode } from 'react';
import type { Editor } from '@tiptap/react';
import { Button } from 'primereact/button';

interface ToolbarButtonProps {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: ReactNode;
  style?: CSSProperties;
}

function ToolbarButton({ onClick, active, disabled, title, children, style }: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      text
      size="small"
      severity={active ? 'info' : 'secondary'}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`toolbar-button${active ? ' toolbar-button-active' : ''}`}
      onClick={onClick}
      onMouseDown={(e) => e.preventDefault()}
    >
      <span style={style}>{children}</span>
    </Button>
  );
}

function ToolbarDivider() {
  return <span className="toolbar-divider" />;
}

export function EditorToolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return null;

  const setLink = () => {
    const previousUrl = editor.getAttributes('link').href as string | undefined;
    if (previousUrl) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const url = window.prompt('Link URL');
    if (!url) return;
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };

  return (
    <div className="editor-toolbar flex align-items-center gap-1 flex-wrap">
      <ToolbarButton title="Undo" onClick={() => editor.chain().focus().undo().run()}>
        <i className="pi pi-undo" />
      </ToolbarButton>
      <ToolbarButton title="Redo" onClick={() => editor.chain().focus().redo().run()}>
        <i className="pi pi-replay" />
      </ToolbarButton>

      <ToolbarDivider />

      <ToolbarButton
        title="Paragraph"
        active={editor.isActive('paragraph')}
        onClick={() => editor.chain().focus().setParagraph().run()}
      >
        ¶
      </ToolbarButton>
      <ToolbarButton
        title="Heading 1"
        active={editor.isActive('heading', { level: 1 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        style={{ fontWeight: 700 }}
      >
        H1
      </ToolbarButton>
      <ToolbarButton
        title="Heading 2"
        active={editor.isActive('heading', { level: 2 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        style={{ fontWeight: 700 }}
      >
        H2
      </ToolbarButton>
      <ToolbarButton
        title="Heading 3"
        active={editor.isActive('heading', { level: 3 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        style={{ fontWeight: 700 }}
      >
        H3
      </ToolbarButton>

      <ToolbarDivider />

      <ToolbarButton
        title="Bold"
        active={editor.isActive('bold')}
        onClick={() => editor.chain().focus().toggleBold().run()}
        style={{ fontWeight: 700 }}
      >
        B
      </ToolbarButton>
      <ToolbarButton
        title="Italic"
        active={editor.isActive('italic')}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        style={{ fontStyle: 'italic' }}
      >
        I
      </ToolbarButton>
      <ToolbarButton
        title="Strikethrough"
        active={editor.isActive('strike')}
        onClick={() => editor.chain().focus().toggleStrike().run()}
        style={{ textDecoration: 'line-through' }}
      >
        S
      </ToolbarButton>
      <ToolbarButton
        title="Inline code"
        active={editor.isActive('code')}
        onClick={() => editor.chain().focus().toggleCode().run()}
        style={{ fontFamily: 'monospace' }}
      >
        {'</>'}
      </ToolbarButton>
      <ToolbarButton
        title={editor.isActive('link') ? 'Remove link' : 'Add link'}
        active={editor.isActive('link')}
        onClick={setLink}
      >
        <i className="pi pi-link" />
      </ToolbarButton>

      <ToolbarDivider />

      <ToolbarButton
        title="Bullet list"
        active={editor.isActive('bulletList')}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <i className="pi pi-list" />
      </ToolbarButton>
      <ToolbarButton
        title="Numbered list"
        active={editor.isActive('orderedList')}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <i className="pi pi-sort-numeric-down" />
      </ToolbarButton>
      <ToolbarButton
        title="Blockquote"
        active={editor.isActive('blockquote')}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        style={{ fontWeight: 700 }}
      >
        &rdquo;
      </ToolbarButton>
      <ToolbarButton
        title="Code block"
        active={editor.isActive('codeBlock')}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
      >
        <i className="pi pi-code" />
      </ToolbarButton>
      <ToolbarButton title="Horizontal rule" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
        <i className="pi pi-minus" />
      </ToolbarButton>
      <ToolbarButton
        title="Insert table"
        active={editor.isActive('table')}
        onClick={() =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
        }
      >
        <i className="pi pi-table" />
      </ToolbarButton>

      {editor.isActive('table') && (
        <>
          <ToolbarDivider />
          <ToolbarButton
            title="Add row below"
            onClick={() => editor.chain().focus().addRowAfter().run()}
          >
            <span style={{ fontSize: '0.75em' }}>+row</span>
          </ToolbarButton>
          <ToolbarButton
            title="Add column right"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
          >
            <span style={{ fontSize: '0.75em' }}>+col</span>
          </ToolbarButton>
          <ToolbarButton title="Delete row" onClick={() => editor.chain().focus().deleteRow().run()}>
            <span style={{ fontSize: '0.75em' }}>-row</span>
          </ToolbarButton>
          <ToolbarButton
            title="Delete column"
            onClick={() => editor.chain().focus().deleteColumn().run()}
          >
            <span style={{ fontSize: '0.75em' }}>-col</span>
          </ToolbarButton>
          <ToolbarButton title="Delete table" onClick={() => editor.chain().focus().deleteTable().run()}>
            <i className="pi pi-trash" />
          </ToolbarButton>
        </>
      )}
    </div>
  );
}
