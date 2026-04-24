// ─────────────────────────────────────────────
// src/services/rapportService.ts
// ─────────────────────────────────────────────
import api from './api';
 
export const rapportService = {
  getDashboard: () => api.get('/rapports/dashboard'),
  getCA: (params: { date_debut: string; date_fin: string; grouper_par?: string }) =>
    api.get('/rapports/chiffre-affaires', { params }),
  getProduitsTop: (params: any) => api.get('/rapports/produits-top', { params }),
  getStockValorise: () => api.get('/rapports/stock-valorise'),
  getCloture: (date?: string) => api.get('/rapports/cloture-journaliere', { params: date ? { date_cloture: date } : {} }),
  getMouvementsStock: (params: any) => api.get('/rapports/mouvements-stock', { params }),
  getClientsTop: (params: any) => api.get('/rapports/clients-top', { params }),
   getTopVendeurs: (params: { date_debut: string; date_fin: string }) =>
   api.get('/rapports/top-vendeurs', { params }),
};