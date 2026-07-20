import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

let lastInitializedTheme: string | null = null;

export function MermaidBlock({ code }: { code: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const idRef = useRef(`mermaid-${Math.random().toString(36).slice(2)}`);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    // Dynamically imported so mermaid's (large, diagram-type-per-chunk) bundle only loads for
    // pages that actually contain a mermaid code block, instead of bloating the main bundle.
    import('mermaid').then(({ default: mermaid }) => {
      if (cancelled) return;

      const mermaidTheme = theme === 'dark' ? 'dark' : 'default';
      if (lastInitializedTheme !== mermaidTheme) {
        mermaid.initialize({ startOnLoad: false, theme: mermaidTheme });
        lastInitializedTheme = mermaidTheme;
      }

      mermaid
        .render(idRef.current, code)
        .then(({ svg }) => {
          if (!cancelled && containerRef.current) {
            containerRef.current.innerHTML = svg;
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : 'Failed to render diagram.');
          }
        });
    });

    return () => {
      cancelled = true;
    };
  }, [code, theme]);

  if (error) {
    return <pre className="mermaid-error">{error}</pre>;
  }

  return <div ref={containerRef} className="mermaid-diagram" />;
}
