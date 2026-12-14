import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Small badge that checks GET /api/health.
export default function ApiStatus() {
  const [status, setStatus] = useState('checking'); // 'checking' | 'online' | 'offline'

  useEffect(() => {
    api('/health')
      .then(() => setStatus('online'))
      .catch(() => setStatus('offline'));
  }, []);

  const label = {
    checking: 'Checking API…',
    online: 'API online',
    offline: 'API offline',
  }[status];

  return (
    <span className={`api-status api-status--${status}`} role="status">
      <span className="api-status__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
