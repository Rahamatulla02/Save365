import { ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Register service worker for offline caching and installability
registerSW({ immediate: true });

// Keep JSX tree wrapped with ErrorBoundary and AuthProvider
const RootTree = (_props: ComponentProps<'div'>) => (
  <ErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </ErrorBoundary>
);

createRoot(document.getElementById('root')!).render(<RootTree />);
