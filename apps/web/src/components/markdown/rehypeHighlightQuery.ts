import { visit } from 'unist-util-visit';
import type { Root, RootContent, Text } from 'hast';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * A rehype plugin (not a React component) that wraps every case-insensitive occurrence of any
 * word in `query` within a <mark class="search-highlight">, operating on the HAST text nodes
 * directly. This is what makes arrival from a search result highlight the term everywhere it
 * appears on the page, including inside headings, list items, table cells, and so on, without
 * needing to special-case every element type react-markdown might render.
 */
export function rehypeHighlightQuery(query: string) {
  const terms = Array.from(new Set(query.trim().split(/\s+/).filter(Boolean))).map(escapeRegExp);

  return (tree: Root) => {
    if (terms.length === 0) return;
    const regex = new RegExp(`(${terms.join('|')})`, 'gi');

    visit(tree, 'text', (node: Text, index, parent) => {
      if (!parent || index === undefined) return;

      const parts = node.value.split(regex);
      if (parts.length <= 1) return;

      // A single capturing group makes String#split alternate [nonmatch, match, nonmatch, ...],
      // so odd indices are always the matched terms (same trick as HighlightedText.tsx).
      const replacement: RootContent[] = parts.map((part, i) =>
        i % 2 === 1
          ? {
              type: 'element',
              tagName: 'mark',
              properties: { className: ['search-highlight'] },
              children: [{ type: 'text', value: part }],
            }
          : { type: 'text', value: part },
      );

      parent.children.splice(index, 1, ...replacement);
      // Tells unist-util-visit to resume after the nodes we just inserted, instead of
      // re-visiting them (they're plain text/mark nodes, nothing left for this visitor to do).
      return index + replacement.length;
    });
  };
}
