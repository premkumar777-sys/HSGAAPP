import { useCallback, useEffect, useState } from 'react';

interface ServiceData<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Load data from a service call. State is set only in promise callbacks, and
 * results from a stale run are ignored. `fetcher` must be stable (define it
 * outside the component or wrap it in useCallback).
 */
export function useServiceData<T>(fetcher: () => Promise<T>, errorMessage: string): ServiceData<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetcher()
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
      })
      .catch(() => {
        if (active) setError(errorMessage);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetcher, errorMessage, reloadKey]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  return { data, loading, error, reload };
}
