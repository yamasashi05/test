import { useEffect, useState } from 'react';

// Lightweight language hook that stays in sync with Sidebar.js
// - Reads from localStorage('language')
// - Listens to custom 'language-changed' event dispatched by Sidebar
// - Listens to 'storage' for cross-tab changes
export default function useLanguage() {
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem('language') || 'th';
    } catch (_) {
      return 'th';
    }
  });

  useEffect(() => {
    const onCustom = (e) => {
      const next = e?.detail || localStorage.getItem('language') || 'th';
      setLanguage(next);
    };
    const onStorage = (e) => {
      if (e.key === 'language') {
        setLanguage(e.newValue || 'th');
      }
    };
    window.addEventListener('language-changed', onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('language-changed', onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return { language };
}

