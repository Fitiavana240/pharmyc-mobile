// src/context/NetworkContext.tsx — Pharmy-C v4.3 FINAL ROBUST
// ─────────────────────────────────────────────────────────────
// PROBLÈME RÉSOLU : le cache se lançait avant que le token
// soit chargé depuis AsyncStorage → Network Error
// SOLUTION : on attend que le token soit présent avant de cacher
// ─────────────────────────────────────────────────────────────
import React, {
  createContext, useContext, useEffect,
  useRef, useState, useCallback, ReactNode,
} from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncService } from '../services/syncService';

interface NetworkContextValue {
  isOnline:       boolean;
  pendingSync:    number;
  isSyncing:      boolean;
  syncNow:        () => Promise<void>;
  refreshPending: () => void;
  triggerCache:   () => void; // ★ appelé par AuthContext après login
}

const NetworkContext = createContext<NetworkContextValue>({
  isOnline:       true,
  pendingSync:    0,
  isSyncing:      false,
  syncNow:        async () => {},
  refreshPending: () => {},
  triggerCache:   () => {},
});

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [isOnline,    setIsOnline]    = useState<boolean>(true);
  const [pendingSync, setPendingSync] = useState<number>(0);
  const [isSyncing,   setIsSyncing]   = useState<boolean>(false);
  const syncingRef = useRef(false);
  const wasOnlineRef = useRef(true);

  const refreshPending = useCallback(() => {
    try {
      setPendingSync(syncService.getPendingCount());
    } catch {
      setPendingSync(0);
    }
  }, []);

  // ★ Lance le cache uniquement si token présent
  const triggerCache = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (!token) return; // Pas encore connecté → ne pas cacher
      const online = await syncService.isOnline();
      if (!online) return;
      await syncService.cacheAll();
      refreshPending();
    } catch {
      // silencieux
    }
  }, [refreshPending]);

  const syncNow = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setIsSyncing(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (!token) return;
      const result = await syncService.syncAll();
      refreshPending();
      if (result.success > 0) {
        await syncService.cacheAll();
      }
    } catch {
      // silencieux
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [refreshPending]);

  useEffect(() => {
    refreshPending();

    const unsubscribe = NetInfo.addEventListener(async (state: NetInfoState) => {
      const online = !!(state.isConnected && state.isInternetReachable);
      setIsOnline(online);

      // Connexion vient d'être rétablie
      if (online && !wasOnlineRef.current) {
        syncNow();
        triggerCache();
      }
      wasOnlineRef.current = online;
    });

    // Vérification initiale — attendre 2s que AuthContext charge le token
    const timer = setTimeout(() => {
      triggerCache();
    }, 2000);

    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []); // eslint-disable-line

  return (
    <NetworkContext.Provider value={{
      isOnline, pendingSync, isSyncing,
      syncNow, refreshPending, triggerCache,
    }}>
      {children}
    </NetworkContext.Provider>
  );
}

export const useNetwork = () => useContext(NetworkContext);