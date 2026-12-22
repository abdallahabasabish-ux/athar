import { useEffect, useState } from 'react';
import { loadStats } from '../storage/statsRepo';
import { buildSummary, EMPTY_SUMMARY, type Summary } from './aggregate';
import { useTasbeeh } from '../counter/SessionProvider';

export function useSummary(): { summary: Summary; loading: boolean } {
  const { revision } = useTasbeeh();
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void loadStats().then(({ days, sessions }) => {
        if (cancelled) return;
        setSummary(buildSummary(days, sessions));
        setLoading(false);
      });
    }, 160);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [revision]);

  return { summary, loading };
}
