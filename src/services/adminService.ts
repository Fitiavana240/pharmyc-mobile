// src/services/adminService.ts

import api from "./api";

export const adminService = {
  getDashboard: () => api.get('/admin/dashboard'),
  getPharmacies: (params?: any) => api.get('/admin/pharmacies', { params }),
  getPharmacie: (id: number) => api.get(`/admin/pharmacies/${id}`),
  getEmployes: (params?: any) => api.get('/admin/employes', { params }),
  getProprietaires: (params?: any) => api.get('/admin/proprietaires', { params }),
  getFournisseurs: (params?: any) => api.get('/admin/fournisseurs', { params }),
  getHistorique: (params?: any) => api.get('/admin/historique', { params }),
  getHistoriqueTypes: () => api.get('/admin/historique/types'),
  getAlertes: () => api.get('/admin/alertes'),
  activerEmploye: (userId: number, est_actif: boolean) => api.patch(`/admin/employes/${userId}/activer`, null, { params: { est_actif } }),
};