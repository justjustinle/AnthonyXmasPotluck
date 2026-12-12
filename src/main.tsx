import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { PotluckProvider } from './state/potluck';
import { ToastProvider } from './state/toasts';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ToastProvider>
        <PotluckProvider>
          <App />
        </PotluckProvider>
      </ToastProvider>
    </ErrorBoundary>
  </StrictMode>,
);
