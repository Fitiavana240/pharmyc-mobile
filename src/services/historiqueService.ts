
// src/services/historiqueService.ts
import api from './api';
 
export const historiqueService = {
  getHistorique: (params?: any) => api.get('/historique', { params }),
  getEntityTypes: () => api.get('/historique/types'),
};
 