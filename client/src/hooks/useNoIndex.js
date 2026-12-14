import { useEffect } from 'react';

// Tells search engines not to index this page. Use it on every private page.
export function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);

    return () => meta.remove();
  }, []);
}
