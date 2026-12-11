import { useEffect, useState } from 'react';

let deferredPrompt = null;
const listeners = new Set();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

export function initPwa() {
  if (typeof window === 'undefined') return;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyListeners();
  });

  if ('serviceWorker' in navigator) {
    if (import.meta.env.DEV) {
      // Never cache Vite dev modules; clean up any previously registered SW/caches from earlier runs
      navigator.serviceWorker.getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ('caches' in window) {
        caches.keys()
          .then((keys) => Promise.all(keys.filter((k) => k.startsWith('swasthya-setu-')).map((k) => caches.delete(k))))
          .catch(() => {});
      }
    } else {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((err) => {
          console.warn('Service worker registration skipped:', err.message);
        });
      });
    }
  }
}

export function usePwaStatus() {
  const [canInstall, setCanInstall] = useState(() => !!deferredPrompt);
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [installed, setInstalled] = useState(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true)
  );

  useEffect(() => {
    const sync = () => {
      setCanInstall(!!deferredPrompt);
      setInstalled(
        window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
      );
    };
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);

    listeners.add(sync);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const mq = window.matchMedia('(display-mode: standalone)');
    if (mq.addEventListener) mq.addEventListener('change', sync);

    return () => {
      listeners.delete(sync);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (mq.removeEventListener) mq.removeEventListener('change', sync);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') deferredPrompt = null;
    notifyListeners();
    return outcome === 'accepted';
  };

  const isIos =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !window.MSStream;

  return { canInstall, online, installed, isIos, promptInstall };
}
