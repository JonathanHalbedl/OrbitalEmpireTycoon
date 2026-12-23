import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Recover once if a hashed lazy chunk fails after a fresh deployment
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const key = 'orbital_chunk_reload';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

// Clear any stale dev-sw.js service worker from earlier dev sessions, and
// only register the production offline worker after first paint.
const setupServiceWorkers = async () => {
  if (!('serviceWorker' in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    const staleRegs = import.meta.env.DEV
      ? regs
      : regs.filter((r) => (r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '').includes('dev-sw.js'));

    if (staleRegs.length > 0) {
      await Promise.all(staleRegs.map((r) => r.unregister().catch(() => false)));
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
      }
      const key = 'orbital_sw_cleaned';
      try {
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, '1');
          window.location.reload();
          return;
        }
      } catch {
        // Ignore sessionStorage restrictions in private iframes
      }
    }
  } catch {
    // Ignore serviceWorker access errors in restricted iframes
  }

  if (import.meta.env.PROD) {
    window.setTimeout(() => {
      try {
        registerSW({ immediate: true });
      } catch {
        // Ignore registration failures cleanly
      }
    }, 1500);
  }
};

if (document.readyState === 'complete') {
  void setupServiceWorkers();
} else {
  window.addEventListener('load', () => void setupServiceWorkers(), { once: true });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
