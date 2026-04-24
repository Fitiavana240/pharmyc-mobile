// src/services/stockService.ts — Pharmy-C v4.3

import api from './api';
import { EntreeStockCreate } from '../types';

export interface EntreeParams {
  produit_id?:  number;
  id_fournisseur?: number;
  date_debut?:  string;
  date_fin?:    string;
  skip?:        number;
  limit?:       number;
}

export interface SortieCreate {
  id_produit:  number;
  quantite:    number;
  motif?:      string;
  date_sortie?: string;
}

export const stockService = {
  // ── Entrées ─────────────────────────────────────────────
  getEntrees: (params?: EntreeParams) =>
    api.get('/entrees_stock', { params }),

  getEntree: (id: number) =>
    api.get(`/entrees_stock/${id}`),

  // FIX #1 : payload typé — inclut prix_achat_unitaire + montant_achat
  addEntree: (data: EntreeStockCreate) =>
    api.post('/entrees_stock', data),

  deleteEntree: (id: number) =>
    api.delete(`/entrees_stock/${id}`),

  // ── Sorties ─────────────────────────────────────────────
  getSorties: (params?: EntreeParams) =>
    api.get('/sorties_stock', { params }),

  addSortie: (data: SortieCreate) =>
    api.post('/sorties_stock', data),

  updateEntreePrixAchat: (entreeId: number, prixUnitaire: number) =>
  api.patch(`/finance/entrees/${entreeId}/prix-achat`, null, {
    params: { prix_achat_unitaire: prixUnitaire },
  }),
};