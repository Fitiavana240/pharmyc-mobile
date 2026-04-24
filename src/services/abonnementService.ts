
// src/services/abonnementService.ts
import api from './api';
import { API_BASE_URL } from '../constants/config';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const abonnementService = {

  
  getMonAbonnement: () => api.get('/abonnements/mon-abonnement'),
  getMesPaiements: (params?: { statut?: string; skip?: number; limit?: number }) =>
    api.get('/abonnements/mes-paiements', { params }),

  soumettrePaiement: (data: { moyen_paiement: string; reference?: string; nb_mois: number; notes?: string }) =>
    api.post('/abonnements/payer', data),
  uploadCapture: (paiementId: number, formData: FormData) =>
    api.post(`/abonnements/upload-capture/${paiementId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getInfosPaiement: () => api.get('/abonnements/infos-paiement'),

  // Admin
  getAdminStats: () => api.get('/abonnements/admin/stats'),
  getAdminListe: (params?: any) => api.get('/abonnements/admin/liste', { params }),
  getAdminPaiements: (params?: any) => api.get('/abonnements/admin/paiements', { params }),
    rejeterPaiement: (id: number, data: { motif_rejet: string }) => api.post(`/abonnements/admin/paiements/${id}/rejeter`, data),
  // src/services/abonnementService.ts
suspendreAbonnement: (pharmacieId: number, data?: any) => 
    api.post(`/abonnements/admin/pharmacie/${pharmacieId}/suspendre`, data ?? {}),
  reactiverAbonnement: (pharmacieId: number, data?: any) => api.post(`/abonnements/admin/pharmacie/${pharmacieId}/reactiver`, data),
  updateNotesAbonnement: (pharmacieId: number, notes_admin: string) => api.patch(`/abonnements/admin/pharmacie/${pharmacieId}/notes`, null, { params: { notes_admin } }),

  async getCaptureUrl(captureUrl: string): Promise<string> {
    const token = await AsyncStorage.getItem('access_token');
    let base = captureUrl;
    if (!captureUrl.startsWith('http')) {
      base = `${API_BASE_URL}${captureUrl.startsWith('/') ? captureUrl : '/' + captureUrl}`;
    }
    const separator = base.includes('?') ? '&' : '?';
    return `${base}${separator}token=${token}`;
  },

validerPaiement: (id: number, data?: any) => 
    api.post(`/abonnements/admin/paiements/${id}/valider`, data ?? {}),

};