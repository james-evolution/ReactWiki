import { describe, it, expect } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { visit } from 'unist-util-visit';
import type { Root, Element } from 'hast';
import { rehypeHighlightQuery } from './rehypeHighlightQuery';

function findMarkedText(tree: Root): string[] {
  const found: string[] = [];
  visit(tree, 'element', (node: Element) => {
    if (node.tagName !== 'mark') return;
    for (const child of node.children) {
      if (child.type === 'text') found.push(child.value);
    }
  });
  return found;
}

async function highlight(markdown: string, query: string): Promise<Root> {
  const processor = unified().use(remarkParse).use(remarkRehype).use(rehypeHighlightQuery, query);
  const mdast = processor.parse(markdown);
  return (await processor.run(mdast)) as Root;
}

describe('rehypeHighlightQuery', () => {
  it('wraps a case-insensitive match in plain prose', async () => {
    const tree = await highlight('Run the local Setup steps before continuing.', 'setup');
    expect(findMarkedText(tree)).toEqual(['Setup']);
  });

  it('wraps every occurrence, including inside a heading and a list item', async () => {
    const tree = await highlight(
      ['# Local Setup', '', '- Local setup takes five minutes.', '- Skip local setup if cached.'].join(
        '\n',
      ),
      'local',
    );
    expect(findMarkedText(tree)).toEqual(['Local', 'Local', 'local']);
  });

  it('wraps each word of a multi-word query independently', async () => {
    const tree = await highlight('The bootstrap script runs locally in a container.', 'bootstrap container');
    expect(findMarkedText(tree)).toEqual(['bootstrap', 'container']);
  });

  it('does nothing for an empty query', async () => {
    const tree = await highlight('Nothing should be highlighted here.', '   ');
    expect(findMarkedText(tree)).toEqual([]);
  });

  it('leaves surrounding inline formatting intact', async () => {
    const tree = await highlight('This is **bold setup** text.', 'setup');
    expect(findMarkedText(tree)).toEqual(['setup']);

    let strongText: string | undefined;
    visit(tree, 'element', (node: Element) => {
      if (node.tagName === 'strong') {
        const text = node.children.find((c) => c.type === 'text');
        // The strong tag's text now has a nested <mark>, so the direct text child is only
        // the part before the match; the important thing is the tag survived, not stayed one string.
        strongText = text && text.type === 'text' ? text.value : undefined;
      }
    });
    expect(strongText).toBe('bold ');
  });
});
