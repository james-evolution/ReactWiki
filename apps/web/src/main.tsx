import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import 'primeflex/primeflex.css';
import 'highlight.js/styles/github-dark.css';
import './styles/global.scss';

import { App } from './App';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found.');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
