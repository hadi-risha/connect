import { useCallback, useEffect, useRef, useState } from 'react';
import { errorInfo } from '@/lib/http';

/** Loads data when the key changes. Ignores answers that arrive after a newer request was made. */
export function useApi<T>(fetcher: () => Promise<T>, key: string, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(enabled);
  const latest = useRef(0);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const load = useCallback(() => {
    const id = ++latest.current;
    setLoading(true);
    setError('');
    fetchRef
      .current()
      .then((d) => latest.current === id && setData(d))
      .catch((e) => latest.current === id && setError(errorInfo(e).message))
      .finally(() => latest.current === id && setLoading(false));
  }, []);

  useEffect(() => {
    if (enabled) load();
  }, [key, enabled, load]);

  return { data, error, loading, reload: load };
}

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
