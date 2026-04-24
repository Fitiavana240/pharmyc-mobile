// ─────────────────────────────────────────────
// src/hooks/useRefresh.ts
// ─────────────────────────────────────────────
import { useState, useCallback } from 'react';
 
export function useRefresh(loadFn: () => Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await loadFn(); } finally { setRefreshing(false); }
  }, [loadFn]);
  return { refreshing, onRefresh };
}