// src/services/notificationService.ts — Pharmy-C v4.2
// ============================================================
// FIX : markAllAsRead ajouté (manquait dans la version précédente)
// ============================================================
import api from './api';

export const notificationService = {
  getNotifications: (params?: {
    non_lues?:   boolean;
    type_notif?: string;
    priorite?:   number;
    skip?:       number;
    limit?:      number;
  }) => api.get('/notifications/', { params }),

  // Marquer une notification comme lue
  markAsRead: (id: number) =>
    api.patch(`/notifications/${id}/read`),

  // Marquer TOUTES comme lues
  markAllAsRead: () =>
    api.patch('/notifications/tout-lire'),

  // Supprimer une notification
  deleteNotification: (id: number) =>
    api.delete(`/notifications/${id}`),
};