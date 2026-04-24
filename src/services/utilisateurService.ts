//src/services/utilisateurService.ts
import api from './api';
 
export const utilisateurService = {
  getMe: () => api.get('/utilisateurs/me'),
 
  updateMe: (data: any) => api.patch('/utilisateurs/me', data),
 
  changePassword: (data: { ancien_mdp: string; nouveau_mdp: string }) =>
    api.patch('/utilisateurs/me/password', data),
 
  // Liste tous les employés
  getEmployes: () => api.get('/pharmacies/employes'),
 
  // Un employé par ID (filtre côté client — backend n'a pas l'endpoint)
  getEmploye: async (id: number) => {
    const res = await api.get('/pharmacies/employes');
    const emp = (res.data as any[]).find((e: any) => e.id === id);
    if (!emp) throw new Error(`Employé #${id} introuvable`);
    return { data: emp };
  },
 
  // Ajouter un employé
  addEmploye: (data: {
    nom: string;
    email: string;
    mot_de_passe: string;
    id_role: number;
    telephone?: string;
  }) => api.post('/pharmacies/employes', data),
 
  // Modifier (nom, est_actif, id_role, telephone, mot_de_passe)
  updateUser: (id: number, data: {
    nom?: string;
    est_actif?: boolean;
    id_role?: number;
    telephone?: string;
    mot_de_passe?: string;
  }) => api.patch(`/utilisateurs/${id}`, data),
 
  deleteUser: (id: number) => api.delete(`/utilisateurs/${id}`),
 
  resetPasswordRequest: (email: string) =>
    api.post('/utilisateurs/reset-password-request', { email }),
 
  resetPasswordConfirm: (data: { email: string; code: string; nouveau_mdp: string }) =>
    api.post('/utilisateurs/reset-password-confirm', data),
};
 