import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import App from './App';
import './styles/globals.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{
          minHeight: '100vh', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', padding: '2rem',
          fontFamily: 'monospace', direction: 'ltr', background: '#F7F1E6',
        }}>
          <h2 style={{ color: '#A33A2A', marginBottom: '1rem' }}>Application Error</h2>
          <pre style={{
            background: '#fff', border: '1px solid #E7D8BD', borderRadius: '8px',
            padding: '1rem', maxWidth: '90vw', overflow: 'auto',
            fontSize: '0.85rem', color: '#3B2615', whiteSpace: 'pre-wrap',
          }}>
            {this.state.error.message}
            {'\n\n'}
            {this.state.error.stack}
          </pre>
          <button
            onClick={() => { localStorage.clear(); window.location.reload(); }}
            style={{
              marginTop: '1.5rem', padding: '0.75rem 1.5rem', background: '#D8A027',
              color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer',
              fontSize: '1rem',
            }}
          >
            Clear Storage &amp; Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <App />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            fontFamily: "'Noto Kufi Arabic', Tahoma, Arial, sans-serif",
            direction: 'rtl',
            background: '#FFFDF8',
            color: '#3B2615',
            border: '1px solid #E7D8BD',
          },
          success: { iconTheme: { primary: '#2F6B3F', secondary: '#FFFDF8' } },
          error: { iconTheme: { primary: '#A33A2A', secondary: '#FFFDF8' } },
        }}
      />
    </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
