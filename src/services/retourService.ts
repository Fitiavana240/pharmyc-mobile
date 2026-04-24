// ─────────────────────────────────────────────
// src/services/retourService.ts
// ─────────────────────────────────────────────
import api from './api';
 
export const retourService = {
  getRetours: (params?: any) => api.get('/retours', { params }),
  getRetour: (id: number) => api.get(`/retours/${id}`),
  createRetour: (data: any) => api.post('/retours', data),
  traiterRetour: (id: number, data: any) => api.patch(`/retours/${id}/traiter`, data),
  deleteRetour: (id: number) => api.delete(`/retours/${id}`),
};
 