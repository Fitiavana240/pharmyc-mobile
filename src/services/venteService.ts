// src/services/venteService.ts — Pharmy-C v4.3

import api from './api';

export interface VenteParams {
  statut?:     string;
  date_debut?: string;
  date_fin?:   string;
  skip?:       number;
  limit?:      number;
}
export interface PaiementPayload {
  montant: number;
  moyen:   string;
}

export const venteService = {
  // FIX #1 : un seul getter pour la liste (getAll supprimé)
  getVentes:       (params?: VenteParams)        => api.get('/ventes', { params }),
  getVente:        (id: number)                  => api.get(`/ventes/${id}`),
  creerCommande:   (data: any)                   => api.post('/ventes/commande', data),
  validerCommande: (id: number)                  => api.post(`/ventes/${id}/valider`),
  payerVente:      (id: number, data: PaiementPayload) => api.post(`/ventes/${id}/payer`, data),
  annulerVente:    (id: number)                  => api.post(`/ventes/${id}/annuler`),
};