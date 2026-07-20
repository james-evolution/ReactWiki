import matter from 'gray-matter';

export interface ParsedPage {
  title?: string;
  order?: number;
  description?: string;
  content: string;
}

export function parsePage(raw: string): ParsedPage {
  const { data, content } = matter(raw);
  return {
    title: typeof data.title === 'string' ? data.title : undefined,
    order: typeof data.order === 'number' ? data.order : undefined,
    description: typeof data.description === 'string' ? data.description : undefined,
    content,
  };
}

export function stringifyPage(content: string, meta: Record<string, unknown>): string {
  const cleaned = Object.fromEntries(
    Object.entries(meta).filter(([, value]) => value !== undefined && value !== ''),
  );
  if (Object.keys(cleaned).length === 0) {
    return content;
  }
  return matter.stringify(content, cleaned);
}
