// src/services/bonCommandeService.ts — Pharmy-C v4.1
// NOUVEAU : updateBC (PATCH) et deleteBC (DELETE)
import api from './api';

export const bonCommandeService = {
  getBonsCommande:  (params?: any) => api.get('/bons_commande', { params }),
  getBonCommande:   (id: number)   => api.get(`/bons_commande/${id}`),
  createBonCommande:(data: any)    => api.post('/bons_commande', data),

  /** Modifier un brouillon — lignes remplacées si fournies */
  updateBonCommande:(id: number, data: any) => api.patch(`/bons_commande/${id}`, data),

  /** Supprimer un brouillon */
  deleteBonCommande:(id: number) => api.delete(`/bons_commande/${id}`),

  envoyerBC:        (id: number)            => api.post(`/bons_commande/${id}/envoyer`),
  receptionnerBC:   (id: number, data: any) => api.post(`/bons_commande/${id}/receptionner`, data),
  annulerBC:        (id: number)            => api.post(`/bons_commande/${id}/annuler`),
};