import type { ReactElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HomePage } from './HomePage';
import { wikiApi } from '../api/wikis';

vi.mock('../api/wikis', () => ({
  wikiApi: { list: vi.fn() },
  assetUrl: vi.fn(),
}));

function renderWithProviders(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('HomePage', () => {
  it('renders a card for each wiki returned by the API', async () => {
    vi.mocked(wikiApi.list).mockResolvedValue([
      { slug: 'platform', title: 'Platform Engineering' },
      { slug: 'data', title: 'Data Engineering' },
    ]);

    renderWithProviders(<HomePage />);

    expect(await screen.findByText('Platform Engineering')).toBeInTheDocument();
    expect(await screen.findByText('Data Engineering')).toBeInTheDocument();
  });

  it('shows an empty-state message when there are no wikis yet', async () => {
    vi.mocked(wikiApi.list).mockResolvedValue([]);

    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/no wikis found yet/i)).toBeInTheDocument();
  });
});
