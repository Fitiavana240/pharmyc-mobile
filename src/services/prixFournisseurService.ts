// src/services/prixFournisseurService.ts — Pharmy-C v4.3

import api from './api';

export interface LookupPrixResult {
  id_produit:         number;
  id_fournisseur:     number;
  prix_ht:            number | null;
  prix_min_ht?:       number | null;
  prix_max_ht?:       number | null;
  nb_commandes?:      number;
  derniere_commande?: string | null;
  source:             'fournisseur_exact' | 'prix_global' | 'aucun';
  produit_nom:        string;
  prix_vente:         number;
}

export interface PrixParProduitResult {
  produit_id:         number;
  produit_nom:        string;
  prix_vente:         number;
  prix_achat_global:  number;
  nb_fournisseurs:    number;
  fournisseurs: {
    id_fournisseur:    number;
    fournisseur_nom:   string;
    fournisseur_actif: boolean;
    prix_ht:           number;
    prix_min_ht:       number;
    prix_max_ht:       number;
    marge_pct:         number;
    nb_commandes:      number;
    derniere_commande: string | null;
    est_meilleur_prix: boolean;
  }[];
}

export const prixFournisseurService = {
  // Renommer pour correspondre à l'appel du composant
  getByFournisseur: (fournisseurId: number) =>
    api.get(`/prix-fournisseur/fournisseur/${fournisseurId}`),  // alias de parFournisseur

  // Conserver l'ancien nom pour compatibilité éventuelle
  parFournisseur: (fournisseurId: number) =>
    api.get(`/prix-fournisseur/fournisseur/${fournisseurId}`),

  // Ajout de la méthode delete (suppression d'une ligne prix)
  delete: (produitId: number, fournisseurId: number) =>
    api.delete(`/prix-fournisseur/${produitId}/${fournisseurId}`),

  // Les autres méthodes (lookup, parProduit, upsert, syncDepuisBC) restent identiques
  lookup: (idProduit: number, idFournisseur: number): Promise<any> =>
    api.get('/prix-fournisseur/lookup', {
      params: { id_produit: idProduit, id_fournisseur: idFournisseur },
    }),

  parProduit: (produitId: number): Promise<any> =>
    api.get(`/prix-fournisseur/produit/${produitId}`),

  upsert: (data: { id_produit: number; id_fournisseur: number; prix_ht: number }): Promise<any> =>
    api.put('/prix-fournisseur/', data),

  syncDepuisBC: (bcId: number): Promise<any> =>
    api.post(`/prix-fournisseur/sync-depuis-bc/${bcId}`),
};