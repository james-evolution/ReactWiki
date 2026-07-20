import { describe, it, expect } from 'vitest';
import { extractH1, setH1Title } from '../src/content/heading.js';

describe('extractH1', () => {
  it('returns the text of a leading H1', () => {
    expect(extractH1('# Local Setup\n\nBody text.\n')).toBe('Local Setup');
  });

  it('skips leading blank lines before the H1', () => {
    expect(extractH1('\n\n# Local Setup\n\nBody text.\n')).toBe('Local Setup');
  });

  it('returns undefined when the first line is not an H1', () => {
    expect(extractH1('Just a paragraph.\n\n# Not the title\n')).toBeUndefined();
  });

  it('does not match an H2 as an H1', () => {
    expect(extractH1('## Section\n\nBody.\n')).toBeUndefined();
  });

  it('returns undefined for empty content', () => {
    expect(extractH1('')).toBeUndefined();
    expect(extractH1('   \n  \n')).toBeUndefined();
  });

  it('trims trailing whitespace from the heading text', () => {
    expect(extractH1('#   Spaced Title   \n')).toBe('Spaced Title');
  });
});

describe('setH1Title', () => {
  it('replaces an existing leading H1', () => {
    expect(setH1Title('# Old Title\n\nBody text.\n', 'New Title')).toBe(
      '# New Title\n\nBody text.\n',
    );
  });

  it('prepends an H1 when the body has no heading', () => {
    expect(setH1Title('Just a paragraph.\n', 'New Title')).toBe(
      '# New Title\n\nJust a paragraph.\n',
    );
  });

  it('prepends an H1 to fully empty content', () => {
    expect(setH1Title('', 'New Title')).toBe('# New Title\n');
  });

  it('does not treat an H2 as the title to replace', () => {
    expect(setH1Title('## Section\n\nBody.\n', 'New Title')).toBe(
      '# New Title\n\n## Section\n\nBody.\n',
    );
  });

  it('drops leading blank lines when replacing', () => {
    expect(setH1Title('\n\n# Old Title\nBody.\n', 'New Title')).toBe('# New Title\nBody.\n');
  });
});
