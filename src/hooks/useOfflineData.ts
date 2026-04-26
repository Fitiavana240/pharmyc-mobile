// src/hooks/useOfflineData.ts — Pharmy-C v4.3
// Hook pour charger données depuis API ou cache local selon la connexion

import { useState, useEffect, useCallback } from 'react';
import { useNetwork } from '../context/NetworkContext';
import { syncService } from '../services/syncService';
import api from '../services/api';

type DataSource = 'produits' | 'clients' | 'stock';

export function useOfflineData(source: DataSource) {
  const { isOnline } = useNetwork();
  const [data,    setData]    = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (isOnline) {
        // En ligne → appel API direct
        let res: any;
        if (source === 'produits') res = await api.get('/produits');
        if (source === 'clients')  res = await api.get('/clients');
        if (source === 'stock')    res = await api.get('/stock/etat');

        const items = res?.data ?? res ?? [];
        setData(Array.isArray(items) ? items : []);
        setFromCache(false);

        // Mettre à jour le cache en arrière-plan
        if (source === 'produits') syncService.cacheProduits();
        if (source === 'clients')  syncService.cacheClients();
        if (source === 'stock')    syncService.cacheStock();
      } else {
        // Hors ligne → lire depuis le cache SQLite
        let cached: any[] = [];
        if (source === 'produits') cached = syncService.getProduitsLocal();
        if (source === 'clients')  cached = syncService.getClientsLocal();
        if (source === 'stock')    cached = syncService.getStockLocal();
        setData(cached);
        setFromCache(true);
      }
    } catch {
      // En cas d'erreur réseau → fallback cache
      let cached: any[] = [];
      if (source === 'produits') cached = syncService.getProduitsLocal();
      if (source === 'clients')  cached = syncService.getClientsLocal();
      if (source === 'stock')    cached = syncService.getStockLocal();
      setData(cached);
      setFromCache(true);
    } finally {
      setLoading(false);
    }
  }, [isOnline, source]);

  useEffect(() => { load(); }, [load]);

  return { data, loading, fromCache, reload: load };
}