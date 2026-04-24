// src/services/pharmacieService.ts
import api from './api';
 
export const pharmacieService = {
  getMyPharmacie: () => api.get('/pharmacies/me'),
  getPharmacie: (id: number) => api.get(`/pharmacies/${id}`),
  updatePharmacie: (id: number, data: any) => api.patch(`/pharmacies/${id}`, data),
  uploadLogo: (id: number, file: any) => {
    const formData = new FormData();
    formData.append('file', file);   // file est l'objet fichier (uri, name, type)
    return api.post(`/pharmacies/${id}/logo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};