import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore SW registration failure on unsupported contexts
    });
  });
} else if ('serviceWorker' in navigator) {
  // Also register in dev/preview so PWA installability works immediately
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore SW registration failure on unsupported contexts
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
