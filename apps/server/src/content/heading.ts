/**
 * A page's title is normalized to be its first top-level heading (an ATX `# Title` as the very
 * first non-blank line of the body), the single rendered source of truth, rather than a
 * separate frontmatter field that duplicates whatever's already in the body. See wikiService's
 * buildPageContent/createPage/movePage for where this is used.
 */

const H1_LINE = /^#(?!#)[ \t]+(.+?)[ \t]*$/;

function splitFirstLine(content: string): { firstLine: string; rest: string } {
  const withoutLeadingBlank = content.replace(/^(?:[ \t]*\r?\n)+/, '');
  const newlineIndex = withoutLeadingBlank.indexOf('\n');
  if (newlineIndex === -1) {
    return { firstLine: withoutLeadingBlank, rest: '' };
  }
  return {
    firstLine: withoutLeadingBlank.slice(0, newlineIndex),
    rest: withoutLeadingBlank.slice(newlineIndex + 1),
  };
}

/** Returns the text of the body's first H1, if its first non-blank line is one. */
export function extractH1(content: string): string | undefined {
  const { firstLine } = splitFirstLine(content);
  return H1_LINE.exec(firstLine.trim())?.[1];
}

/**
 * Sets the body's title: rewrites the first line if it's already an H1, otherwise prepends one.
 * Leading blank lines before the first content are dropped either way.
 */
export function setH1Title(content: string, title: string): string {
  const { firstLine, rest } = splitFirstLine(content);
  const trimmedFirstLine = firstLine.trim();

  if (trimmedFirstLine === '') {
    return `# ${title}\n`;
  }

  if (H1_LINE.test(trimmedFirstLine)) {
    return `# ${title}\n${rest}`;
  }

  return `# ${title}\n\n${firstLine}\n${rest}`;
}
