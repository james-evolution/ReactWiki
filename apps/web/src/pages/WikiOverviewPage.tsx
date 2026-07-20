import { useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { wikiApi } from '../api/wikis';
import { MarkdownView } from '../components/markdown/MarkdownView';
import type { WikiOutletContext } from './WikiLayout';

export function WikiOverviewPage() {
  const { wiki } = useOutletContext<WikiOutletContext>();

  const { data: page, isLoading } = useQuery({
    queryKey: ['page', wiki, 'index.md'],
    queryFn: () => wikiApi.getPage(wiki, 'index.md'),
    retry: false,
  });

  if (isLoading) return <div className="p-4">Loading…</div>;

  if (!page) {
    return (
      <div className="p-4">
        <p>Select a page from the sidebar to get started.</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      <MarkdownView content={page.content} wiki={wiki} basePath="" />
    </div>
  );
}
