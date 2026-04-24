// src/services/financeService.ts — Pharmy-C v4.3

import api from './api';

export const financeService = {
  // ── Dashboard KPIs mois courant ──────────────────────────
  getDashboard: () =>
    api.get('/finance/dashboard'),

  // ── Évolution mensuelle (N derniers mois) ────────────────
  getMensuel: (nbMois = 6) =>
    api.get(`/finance/mensuel?nb_mois=${nbMois}`),

  // ── Rentabilité par produit ──────────────────────────────
  getProduits: (params?: { mois?: number; annee?: number; limit?: number }) =>
    api.get('/finance/produits', { params }),

  // ── Historique achats (entrées stock avec prix) ──────────
  getAchats: (params?: {
    date_debut?:    string;
    date_fin?:      string;
    id_fournisseur?: number;
    skip?:          number;
    limit?:         number;
  }) => api.get('/finance/achats', { params }),

  // ── Synthèse achats par fournisseur / produit / mois ─────
  getSyntheseAchats: (params?: { date_debut?: string; date_fin?: string }) =>
    api.get('/finance/synthese-achats', { params }),

  // ── KPIs financiers des bons de commande ─────────────────
  getBonsCommande: (params?: {
    date_debut?: string;
    date_fin?:   string;
    statut?:     string;
    skip?:       number;
    limit?:      number;
  }) => api.get('/finance/bons-commande', { params }),

  // ── Définir le prix d'achat de référence d'un produit ────
  setPrixAchatProduit: (produitId: number, prixAchat: number) =>
    api.patch(`/finance/produits/${produitId}/prix-achat`, null, {
      params: { prix_achat: prixAchat },
    }),

  // ── Corriger le prix d'achat d'une entrée existante ──────
  setPrixAchatEntree: (entreeId: number, prixAchatUnitaire: number) =>
    api.patch(`/finance/entrees/${entreeId}/prix-achat`, null, {
      params: { prix_achat_unitaire: prixAchatUnitaire },
    }),
};