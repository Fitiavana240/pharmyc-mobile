// src/services/syncService.ts — Pharmy-C v4.3 FINAL
import NetInfo from '@react-native-community/netinfo';
import db from '../database/localDb';
import api from './api';

export const syncService = {

  async isOnline(): Promise<boolean> {
    try {
      const state = await NetInfo.fetch();
      return !!(state.isConnected && state.isInternetReachable);
    } catch {
      return false;
    }
  },

  addToQueue(action: string, endpoint: string, method: string, payload: any) {
    try {
      db.runSync(
        `INSERT INTO sync_queue (action, endpoint, method, payload) VALUES (?, ?, ?, ?)`,
        [action, endpoint, method, JSON.stringify(payload)]
      );
    } catch (err) {
      console.warn('[Queue] Erreur ajout:', err);
    }
  },

  async syncAll(): Promise<{ success: number; failed: number }> {
    const online = await this.isOnline();
    if (!online) return { success: 0, failed: 0 };

    let queue: any[] = [];
    try {
      queue = db.getAllSync(
        `SELECT * FROM sync_queue WHERE synced = 0 ORDER BY created_at ASC`
      ) as any[];
    } catch {
      return { success: 0, failed: 0 };
    }

    let success = 0;
    let failed = 0;

    for (const item of queue) {
      try {
        const payload = JSON.parse(item.payload);
        if      (item.method === 'POST')   await api.post(item.endpoint, payload);
        else if (item.method === 'PATCH')  await api.patch(item.endpoint, payload);
        else if (item.method === 'PUT')    await api.put(item.endpoint, payload);
        else if (item.method === 'DELETE') await api.delete(item.endpoint);

        db.runSync(`UPDATE sync_queue SET synced = 1 WHERE id = ?`, [item.id]);
        success++;
      } catch {
        const retries = (item.retry_count ?? 0) + 1;
        db.runSync(
          `UPDATE sync_queue SET retry_count = ? WHERE id = ?`,
          [retries, item.id]
        );
        if (retries >= 5) {
          db.runSync(`UPDATE sync_queue SET synced = 2 WHERE id = ?`, [item.id]);
        }
        failed++;
      }
    }

    return { success, failed };
  },

  getPendingCount(): number {
    try {
      const result = db.getFirstSync(
        `SELECT COUNT(*) as count FROM sync_queue WHERE synced = 0`
      ) as any;
      return result?.count ?? 0;
    } catch {
      return 0;
    }
  },

  // ── Cache produits ────────────────────────────────────────
  async cacheProduits() {
    try {
      const res = await api.get('/produits');
      const produits = (res as any)?.data ?? [];
      if (!Array.isArray(produits)) return;
      db.runSync(`DELETE FROM produits_cache`);
      for (const p of produits) {
        db.runSync(
          `INSERT OR REPLACE INTO produits_cache (id, data) VALUES (?, ?)`,
          [p.id, JSON.stringify(p)]
        );
      }
      console.log(`[Cache] ${produits.length} produits mis en cache`);
    } catch (err) {
      console.warn('[Cache] Erreur produits:', err);
    }
  },

  getProduitsLocal(): any[] {
    try {
      const rows = db.getAllSync(`SELECT data FROM produits_cache`) as any[];
      return rows.map(r => JSON.parse(r.data));
    } catch {
      return [];
    }
  },

  // ── Cache clients ─────────────────────────────────────────
  async cacheClients() {
    try {
      const res = await api.get('/clients');
      const clients = (res as any)?.data ?? [];
      if (!Array.isArray(clients)) return;
      db.runSync(`DELETE FROM clients_cache`);
      for (const c of clients) {
        db.runSync(
          `INSERT OR REPLACE INTO clients_cache (id, data) VALUES (?, ?)`,
          [c.id, JSON.stringify(c)]
        );
      }
      console.log(`[Cache] ${clients.length} clients mis en cache`);
    } catch (err) {
      console.warn('[Cache] Erreur clients:', err);
    }
  },

  getClientsLocal(): any[] {
    try {
      const rows = db.getAllSync(`SELECT data FROM clients_cache`) as any[];
      return rows.map(r => JSON.parse(r.data));
    } catch {
      return [];
    }
  },

  // ── Cache stock — utilise /produits (contient stock_boite) ─
  async cacheStock() {
    try {
      const res = await api.get('/produits');
      const items = (res as any)?.data ?? [];
      if (!Array.isArray(items)) return;
      db.runSync(`DELETE FROM stock_cache`);
      for (const s of items) {
        db.runSync(
          `INSERT OR REPLACE INTO stock_cache (id_produit, data) VALUES (?, ?)`,
          [s.id, JSON.stringify(s)]
        );
      }
    } catch (err) {
      console.warn('[Cache] Erreur stock:', err);
    }
  },

  getStockLocal(): any[] {
    try {
      const rows = db.getAllSync(`SELECT data FROM stock_cache`) as any[];
      return rows.map(r => JSON.parse(r.data));
    } catch {
      return [];
    }
  },

  async cacheAll() {
    await Promise.allSettled([
      this.cacheProduits(),
      this.cacheClients(),
      this.cacheStock(),
    ]);
    console.log('[Cache] Mise en cache complète terminée');
  },
};