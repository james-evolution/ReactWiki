import {
  isValidElement,
  useRef,
  useState,
  type ClassAttributes,
  type ComponentProps,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import ReactMarkdown, { type Components, type ExtraProps } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { MermaidBlock } from './MermaidBlock';
import { assetUrl } from '../../api/wikis';
import { rehypeHighlightQuery } from './rehypeHighlightQuery';

interface Props {
  content: string;
  wiki: string;
  /** The page's category slug (or "" for the wiki-root index page), used to resolve relative image paths. */
  basePath: string;
  /** When set (typically arriving from a search result), highlights every occurrence of this term. */
  highlightQuery?: string;
}

function resolveRelativePath(baseDir: string, relPath: string): string {
  if (/^([a-z][a-z0-9+.-]*:)?\/\//i.test(relPath) || relPath.startsWith('data:')) {
    return relPath;
  }
  const stack = baseDir.split('/').filter(Boolean);
  for (const part of relPath.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function isMermaidChild(children: ReactNode): boolean {
  const child = Array.isArray(children) ? children[0] : children;
  return isValidElement(child) && child.type === MermaidBlock;
}

const COPY_RESET_MS = 1500;

type PreProps = ClassAttributes<HTMLPreElement> & HTMLAttributes<HTMLPreElement> & ExtraProps;

/** Wraps a fenced code block's <pre> with a hover-revealed "copy to clipboard" button. */
function CodeBlock({ children }: PreProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  // Mermaid diagrams render as an SVG (via MermaidBlock), not literal code text, so there's
  // nothing meaningful for a "copy" button to copy, so leave those alone.
  if (isMermaidChild(children)) {
    return <pre>{children}</pre>;
  }

  const handleCopy = () => {
    const text = preRef.current?.textContent ?? '';
    void navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPY_RESET_MS);
  };

  return (
    <div className="code-block">
      <button
        type="button"
        className="code-copy-button"
        onClick={handleCopy}
        aria-label={copied ? 'Copied' : 'Copy code'}
        title={copied ? 'Copied!' : 'Copy code'}
      >
        <i className={copied ? 'pi pi-check' : 'pi pi-copy'} />
      </button>
      <pre ref={preRef}>{children}</pre>
    </div>
  );
}

export function MarkdownView({ content, wiki, basePath, highlightQuery }: Props) {
  const rehypePlugins: ComponentProps<typeof ReactMarkdown>['rehypePlugins'] = highlightQuery?.trim()
    ? [rehypeHighlight, [rehypeHighlightQuery, highlightQuery]]
    : [rehypeHighlight];

  const components: Components = {
    pre: CodeBlock,
    code(props) {
      const { className, children, ...rest } = props;
      const language = /language-(\w+)/.exec(className ?? '')?.[1];
      if (language === 'mermaid') {
        return <MermaidBlock code={String(children).replace(/\n$/, '')} />;
      }
      return (
        <code className={className} {...rest}>
          {children}
        </code>
      );
    },
    img(props) {
      const { src, alt, ...rest } = props;
      const resolvedSrc = src ? assetUrl(wiki, resolveRelativePath(basePath, src)) : undefined;
      return <img src={resolvedSrc} alt={alt ?? ''} {...rest} />;
    },
  };

  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={rehypePlugins} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
