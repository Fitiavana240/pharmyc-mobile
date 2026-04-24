// src/services/factureService.ts — Pharmy-C v4.3
// ============================================================
// NOUVEAUTÉS :
//   - getTicketData(id)         : données ticket depuis facture
//   - getTicketDepuisVente(id)  : données ticket depuis vente
// ============================================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../constants/config';
import api from './api';

export const factureService = {
  getFactures:   (params?: any) => api.get('/factures', { params }),
  getFacture:    (id: number)   => api.get(`/factures/${id}`),
  createFacture: (data: any)    => api.post('/factures', data),
  updateFacture: (id: number, data: any) => api.patch(`/factures/${id}`, data),
  deleteFacture: (id: number)   => api.delete(`/factures/${id}`),

  genererPdf: (id: number) => api.post(`/factures/${id}/generer-pdf`),

  // ★ NOUVEAU — Données ticket depuis une facture
  getTicketData: (factureId: number) =>
    api.get(`/factures/${factureId}/ticket`),

  // ★ NOUVEAU — Données ticket depuis une vente (raccourci)
  getTicketDepuisVente: (venteId: number) =>
    api.get(`/factures/vente/${venteId}/ticket`),

  async getPdfUrl(pdfUrl: string): Promise<string> {
    const token = await AsyncStorage.getItem('access_token');
    let base = pdfUrl;
    if (!pdfUrl.startsWith('http')) {
      base = `${API_BASE_URL}${pdfUrl.startsWith('/') ? pdfUrl : '/' + pdfUrl}`;
    }
    const separator = base.includes('?') ? '&' : '?';
    return `${base}${separator}token=${token}`;
  },
};