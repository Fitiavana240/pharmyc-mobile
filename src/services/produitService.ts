
// ─────────────────────────────────────────────
// src/services/produitService.ts
// ─────────────────────────────────────────────
import api from './api';
 
export const produitService = {
  getProduits: (params?: any) => api.get('/produits', { params }),
  getProduit: (id: number) => api.get(`/produits/${id}`),
  createProduit: (data: any) => api.post('/produits', data),
  updateProduit: (id: number, data: any) => api.patch(`/produits/${id}`, data),
  deleteProduit: (id: number) => api.delete(`/produits/${id}`),
  getLowStock: () => api.get('/produits/low-stock'),
  getExpiring: (days = 30) => api.get('/produits/expiring', { params: { days } }),
   uploadImage: (id: number, formData: FormData) =>
   api.post(`/produits/${id}/image`, formData, {
     headers: { 'Content-Type': 'multipart/form-data' },
   }),
 deleteImage: (id: number) =>
   api.delete(`/produits/${id}/image`),
};