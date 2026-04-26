// src/database/localDb.ts — Pharmy-C v4.3
// Base SQLite locale pour le mode offline-first
// Stocke : ventes, produits, clients, stock, commandes

import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('pharmy_local.db');

export function initLocalDb() {
  db.execSync(`
    PRAGMA journal_mode = WAL;

    -- File de synchronisation : toutes les actions offline
    CREATE TABLE IF NOT EXISTS sync_queue (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      action      TEXT NOT NULL,
      endpoint    TEXT NOT NULL,
      method      TEXT NOT NULL,
      payload     TEXT NOT NULL,
      created_at  TEXT DEFAULT (datetime('now')),
      synced      INTEGER DEFAULT 0,
      retry_count INTEGER DEFAULT 0
    );

    -- Cache produits
    CREATE TABLE IF NOT EXISTS produits_cache (
      id         INTEGER PRIMARY KEY,
      data       TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- Cache clients
    CREATE TABLE IF NOT EXISTS clients_cache (
      id         INTEGER PRIMARY KEY,
      data       TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- Ventes créées offline (avant sync)
    CREATE TABLE IF NOT EXISTS ventes_offline (
      local_id   TEXT PRIMARY KEY,
      data       TEXT NOT NULL,
      synced     INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Cache stock (lecture seule offline)
    CREATE TABLE IF NOT EXISTS stock_cache (
      id_produit INTEGER PRIMARY KEY,
      data       TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

export default db;