// src/services/ordonnanceService.ts — Pharmy-C v4.1 NOUVEAU
// ============================================================
// Service manquant — référencé dans hooks/index.ts
// ============================================================
import api from './api';

export const ordonnanceService = {
  getOrdonnances: (params?: any) =>
    api.get('/ordonnances', { params }),

  getOrdonnance: (id: number) =>
    api.get(`/ordonnances/${id}`),

  createOrdonnance: (data: any) =>
    api.post('/ordonnances', data),

  updateOrdonnance: (id: number, data: any) =>
    api.patch(`/ordonnances/${id}`, data),

  deleteOrdonnance: (id: number) =>
    api.delete(`/ordonnances/${id}`),

  dispenserOrdonnance: (id: number, data: any) =>
    api.post(`/ordonnances/${id}/dispenser`, data),
};