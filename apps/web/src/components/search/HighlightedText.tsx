import { Fragment } from 'react';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Wraps every case-insensitive occurrence of any word in `query` within `text` in a <mark>. */
export function HighlightedText({ text, query }: { text: string; query: string }) {
  const terms = Array.from(new Set(query.trim().split(/\s+/).filter(Boolean))).map(escapeRegExp);

  if (terms.length === 0) {
    return <>{text}</>;
  }

  // A single capturing group makes String#split alternate [nonmatch, match, nonmatch, ...],
  // starting with a (possibly empty) non-match, so odd indices are always the matched terms.
  const parts = text.split(new RegExp(`(${terms.join('|')})`, 'gi'));

  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="search-highlight">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
