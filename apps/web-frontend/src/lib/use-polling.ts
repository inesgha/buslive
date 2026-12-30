'use client';

import { useEffect, useState } from 'react';

/** Requête rafraîchie périodiquement, avec nettoyage à la démonte. */
export function usePolling<T>(
  fetcher: () => Promise<T>,
  intervalMs: number,
  deps: readonly unknown[] = [],
): { data: T | null; error: string | null; loading: boolean; refresh: () => Promise<void> } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const key = JSON.stringify(deps);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const result = await fetcher();
        if (!active) return;
        setData(result);
        setError(null);
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'Erreur inconnue');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    const timer = setInterval(() => void load(), intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
    // `key` résume `deps` ; `fetcher` est recréé à chaque rendu mais subit la même requête.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, intervalMs, tick]);

  return { data, error, loading, refresh: async () => setTick((t) => t + 1) };
}
