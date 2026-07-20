import CodeMirror from '@uiw/react-codemirror';
import { markdown } from '@codemirror/lang-markdown';
import { EditorView } from '@codemirror/view';

interface Props {
  value: string;
  onChange: (value: string) => void;
  dark: boolean;
}

export function RawMarkdownEditor({ value, onChange, dark }: Props) {
  return (
    <CodeMirror
      value={value}
      height="100%"
      theme={dark ? 'dark' : 'light'}
      extensions={[markdown(), EditorView.lineWrapping]}
      onChange={onChange}
    />
  );
}
