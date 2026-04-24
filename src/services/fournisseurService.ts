// src/services/fournisseurService.ts
import api from './api';
 
export const fournisseurService = {
  getFournisseurs: (params?: any) => api.get('/fournisseurs', { params }),
  getFournisseur: (id: number) => api.get(`/fournisseurs/${id}`),
  createFournisseur: (data: any) => api.post('/fournisseurs', data),
  updateFournisseur: (id: number, data: any) => api.patch(`/fournisseurs/${id}`, data),
  deleteFournisseur: (id: number) => api.delete(`/fournisseurs/${id}`),
  searchFournisseurs: (q: string) =>
    api.get('/fournisseurs', { params: { search: q, limit: 10 } }),

};