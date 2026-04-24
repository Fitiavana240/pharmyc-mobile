// ============================================================
// src/services/messageService.ts — VERSION COMPLÈTE
// Ajouts : envoyerFichier, appel vidéo/audio
// ============================================================
import api from './api';
 
export const messageService = {
  // ── Conversations ──────────────────────────────────────
  getConversations: () =>
    api.get('/messages/conversations'),
 
  getConversation: (id: number, params?: { skip?: number; limit?: number }) =>
    api.get(`/messages/conversations/${id}`, { params }),
 
  creerConversation: (data: {
    sujet?:           string;
    participant_ids?: number[];
    id_fournisseur?:  number;
  }) => api.post('/messages/conversations', data),
 
  // ── Messages texte ─────────────────────────────────────
  envoyerMessage: (convId: number, contenu: string, type_msg = 'texte') =>
    api.post(`/messages/conversations/${convId}/envoyer`, { contenu, type_msg }),
 
  // ── Envoi fichier (PDF, image) ─────────────────────────
  // FormData avec champ "file"
  envoyerFichier: (convId: number, formData: FormData) =>
    api.post(`/messages/conversations/${convId}/fichier`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
 
  // ── Appels vidéo / audio ───────────────────────────────
  // Initier un appel → retourne { call_id, token, channel }
  demarrerAppel: (convId: number, type: 'video' | 'audio') =>
    api.post(`/messages/conversations/${convId}/appel`, { type_appel: type }),
 
  // Terminer / refuser un appel
  terminerAppel: (convId: number, callId: string) =>
    api.delete(`/messages/conversations/${convId}/appel/${callId}`),
 
  // ── Personnes disponibles ──────────────────────────────
  getEmployes: () => api.get('/messages/employes'),
  getOnline:   () => api.get('/messages/online'),
};
 