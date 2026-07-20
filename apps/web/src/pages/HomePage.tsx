import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ProgressSpinner } from 'primereact/progressspinner';
import { Message } from 'primereact/message';
import { Button } from 'primereact/button';
import { wikiApi } from '../api/wikis';
import { WikiCard } from '../components/home/WikiCard';
import { NewWikiDialog } from '../components/dialogs/NewWikiDialog';

export function HomePage() {
  const [newWikiOpen, setNewWikiOpen] = useState(false);

  const { data: wikis, isLoading, isError } = useQuery({
    queryKey: ['wikis'],
    queryFn: wikiApi.list,
  });

  return (
    <div className="p-4">
      <div className="flex justify-content-between align-items-center mb-3">
        <h1 className="m-0">Wikis</h1>
        <Button label="New wiki" icon="pi pi-plus" onClick={() => setNewWikiOpen(true)} />
      </div>

      {isLoading && <ProgressSpinner style={{ width: '2.5rem', height: '2.5rem' }} />}

      {isError && <Message severity="error" text="Could not load wikis from the content repo." />}

      {wikis && wikis.length === 0 && (
        <Message
          severity="info"
          text='No wikis found yet, click "New wiki" or add a folder to the content repo to get started.'
        />
      )}

      {wikis && wikis.length > 0 && (
        <div className="grid">
          {wikis.map((wiki) => (
            <div key={wiki.slug} className="col-12 md:col-6 lg:col-4">
              <WikiCard wiki={wiki} />
            </div>
          ))}
        </div>
      )}

      {newWikiOpen && <NewWikiDialog onClose={() => setNewWikiOpen(false)} />}
    </div>
  );
}
