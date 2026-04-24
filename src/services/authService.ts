// src/services/authService.ts
import api from './api';

export const authService = {
  login: (email: string, password: string) => {
    const params = new URLSearchParams();
    params.append('username', email);
    params.append('password', password);
    return api.post('/auth/login', params, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
  },
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/utilisateurs/me'),
  resetPasswordRequest: (email: string) => api.post('/utilisateurs/reset-password-request', { email }),
  resetPasswordConfirm: (email: string, code: string, nouveau_mot_de_passe: string) =>
    api.post('/utilisateurs/reset-password-confirm', { email, code, nouveau_mot_de_passe }),
};