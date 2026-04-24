//src/services/entreeSortieService.ts — Pharmy-C v4.3
import api from './api';

export const entreeSortieService = {
  getEntreesByProduit: (produitId: number) => api.get(`/entrees_stock?produit_id=${produitId}`),
  getSortiesByProduit: (produitId: number) => api.get(`/sorties_stock?produit_id=${produitId}`),
};