// src/services/venteService.ts — Pharmy-C v4.3 OFFLINE
// Support offline : creerCommande enregistre localement si pas de connexion

import api from './api';
import { syncService } from './syncService';
import { Alert } from 'react-native';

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
  getVentes:       (params?: VenteParams) => api.get('/ventes', { params }),
  getVente:        (id: number)           => api.get(`/ventes/${id}`),
  validerCommande: (id: number)           => api.post(`/ventes/${id}/valider`),
  payerVente:      (id: number, data: PaiementPayload) => api.post(`/ventes/${id}/payer`, data),
  annulerVente:    (id: number)           => api.post(`/ventes/${id}/annuler`),

  // ★ MODIFIÉ — Supporte le mode offline
  async creerCommande(data: any): Promise<any> {
    const online = await syncService.isOnline();

    if (online) {
      // Connexion disponible → envoi direct au backend
      return api.post('/ventes/commande', data);
    } else {
      // Pas de connexion → stocker localement
      syncService.addToQueue(
        'CREATE_VENTE',
        '/ventes/commande',
        'POST',
        data
      );

      // Retourner une réponse simulée pour que l'UI ne plante pas
      return {
        data: {
          id:         `offline_${Date.now()}`,
          code:       `OFF-${Date.now()}`,
          statut:     'brouillon',
          total:      data.items?.reduce((s: number, i: any) => s + (i.prix_unitaire * i.quantite_piece), 0) ?? 0,
          offline:    true,
          ...data,
        }
      };
    }
  },
};