import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './context/ThemeContext';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './pages/HomePage';
import { WikiLayout } from './pages/WikiLayout';
import { WikiOverviewPage } from './pages/WikiOverviewPage';
import { PageViewPage } from './pages/PageViewPage';
import { PageEditorPage } from './pages/PageEditorPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<HomePage />} />
              <Route path=":wiki" element={<WikiLayout />}>
                <Route index element={<WikiOverviewPage />} />
                <Route path=":category/:page" element={<PageViewPage />} />
                <Route path=":category/:page/edit" element={<PageEditorPage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
