// ─────────────────────────────────────────────
// src/services/clientService.ts
// ─────────────────────────────────────────────
import api from './api';
 
export const clientService = {
  getClients: (params?: any) => api.get('/clients', { params }),
  getClient: (id: number) => api.get(`/clients/${id}`),
  createClient: (data: any) => api.post('/clients', data),
  updateClient: (id: number, data: any) => api.patch(`/clients/${id}`, data),
  deleteClient: (id: number) => api.delete(`/clients/${id}`),
};