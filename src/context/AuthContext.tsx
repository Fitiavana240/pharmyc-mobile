// src/context/AuthContext.tsx — Pharmy-C v4.4 CORRIGÉ
// ============================================================
// CORRECTION NAVIGATION AVEC HISTORIQUE :
//   - login() utilise router.push() pour préserver l'historique
//   - Nouvelle fonction goToLoginWithHistory() pour retours
//   - restaurerSession() ne redirige toujours pas
//   - logout() appelle goToLoginWithHistory() pour reset proper
// ============================================================
import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import { User } from '../types';
import { useDevise } from './DeviseContext';
import { router } from 'expo-router';

interface AuthContextType {
  user:          User | null;
  token:         string | null;
  isLoading:     boolean;
  login:         (email: string, password: string) => Promise<{
    success: boolean;
    message?: string;
    error?: string;
    data?: {
      pharmacie_id?:      number;
      abonnement_expire?: boolean;
      abonnement_statut?: string;
      role?: string;
    };
  }>;
  logout:        () => Promise<void>;
  register:      (nom: string, email: string, password: string, telephone?: string) => Promise<{
    success: boolean;
    error?: string;
    user?: any;
  }>;
  confirmEmail:  (email: string, code: string) => Promise<{
    success: boolean;
    error?: string;
  }>;
  resendCode:    (email: string) => Promise<{
    success: boolean;
    error?: string;
  }>;
  createPharmacy:(data: any) => Promise<{
    success: boolean;
    error?: string;
    pharmacie?: any;
  }>;
  goToLoginWithHistory: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user,      setUser]      = useState<User | null>(null);
  const [token,     setToken]     = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const { setDevise, rechargerDepuisApi } = useDevise();

  // ── Restaurer session ─────────────────────────────────────
  // ✅ CORRECTION : on restaure UNIQUEMENT l'état (user, token, devise).
  //    On NE navigue PAS ici. C'est AppLayout (_layout.tsx) qui gère
  //    les redirections via <Redirect> selon l'état de l'utilisateur.
  useEffect(() => {
    const restaurerSession = async () => {
      try {
        const storedToken = await AsyncStorage.getItem('access_token');
        const storedUser  = await AsyncStorage.getItem('user');

        if (storedToken && storedUser) {
          setToken(storedToken);
          const userData: User = JSON.parse(storedUser);
          setUser(userData);

          if (userData.pharmacie_id) {
            rechargerDepuisApi(userData.pharmacie_id).catch(() => {});
          }
        }
      } catch (e) {
        console.error('Erreur restauration session :', e);
      } finally {
        setIsLoading(false);
      }
    };

    restaurerSession();
  }, []);

  // ── Naviguer vers login avec reset d'historique ──────────
  // ✅ NOUVEAU : fonction pour logout avec nettoyage d'historique
  const goToLoginWithHistory = useCallback(() => {
    // Utiliser replace() UNIQUEMENT pour logout (retour to login)
    // car on veut vraiment effacer l'historique ici
    router.replace('/login');
  }, []);

  // ── Login ─────────────────────────────────────────────────
  // ✅ CORRECTION : utiliser router.push() pour conserver historique
  // sauf pour les redirections d'abonnement expiré
  const login = async (email: string, password: string) => {
    try {
      const params = new URLSearchParams();
      params.append('username', email);
      params.append('password', password);

      const response = await api.post('/auth/login', params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });

      const { access_token, message: loginMessage } = response.data;

      await AsyncStorage.setItem('access_token', access_token);
      setToken(access_token);

      const meResponse = await api.get('/utilisateurs/me', {
        headers: { Authorization: `Bearer ${access_token}` },
      });
      const me = meResponse.data;
      const role = me.role_name || me.role;

      let abonnementExpire = false;
      let abonnementStatut = 'actif';
      if (role !== 'admin') {
        try {
          const aboRes = await api.get('/abonnements/mon-abonnement', {
            headers: { Authorization: `Bearer ${access_token}` },
          });
          const abo = aboRes.data;
          abonnementStatut = abo.statut || 'actif';

          const statutsBloquants = ['expire', 'suspendu', 'inactif'];
          if (!abo.actif || statutsBloquants.includes(abonnementStatut)) {
            abonnementExpire = true;
          }
        } catch {
          abonnementExpire = false;
        }
      }

      const userData: User = {
        id:                 me.id,
        email:              me.email,
        nom:                me.nom,
        role:               role,
        pharmacie_id:       me.id_pharmacie,
        est_actif:          me.est_actif,
        confirmation_email: me.confirmation_email,
        telephone:          me.telephone,
      };

      await AsyncStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);

      if (me.id_pharmacie) {
        await rechargerDepuisApi(me.id_pharmacie);
      }

      // ✅ Redirection après login avec router.push() pour historique
      if (abonnementExpire) {
        if (role === 'proprietaire') {
          router.push({
            pathname: '/(app)/abonnement',
            params:   { statut: abonnementStatut },
          } as any);
        } else {
          router.push({
            pathname: '/(app)/subscription-expired',
            params:   { statut: abonnementStatut },
          } as any);
        }
      } else if (role === 'admin') {
        router.push('/(app)/admin' as any);
      } else {
        router.push('/(app)/dashboard');
      }

      return {
        success: true,
        message: loginMessage || `Bienvenue, ${userData.nom} !`,
        data: {
          pharmacie_id:      userData.pharmacie_id ?? undefined,
          abonnement_expire: abonnementExpire,
          abonnement_statut: abonnementStatut,
          role,
        },
      };

    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Email ou mot de passe incorrect',
      };
    }
  };

  // ── Déconnexion ───────────────────────────────────────────
  // ✅ CORRECTION : appeler goToLoginWithHistory() pour nettoyage
  const logout = async () => {
    try {
      const storedToken = await AsyncStorage.getItem('access_token');
      if (storedToken) {
        await api.post(
          '/auth/logout',
          {},
          { headers: { Authorization: `Bearer ${storedToken}` } },
        );
      }
    } catch {
      // Endpoint absent ou réseau KO → on continue quand même
    }

    await AsyncStorage.multiRemove(['access_token', 'user', 'pharmacie_devise']);
    setToken(null);
    setUser(null);
    setDevise('MGA');

    // Naviguer vers login avec nettoyage d'historique
    goToLoginWithHistory();
  };

  // ── Confirmation email ────────────────────────────────────
  const confirmEmail = async (email: string, code: string) => {
    try {
      const response = await api.post('/utilisateurs/confirm', { email, code });
      const { access_token } = response.data;

      await AsyncStorage.setItem('access_token', access_token);
      setToken(access_token);

      const meResponse = await api.get('/utilisateurs/me', {
        headers: { Authorization: `Bearer ${access_token}` },
      });
      const me = meResponse.data;

      const userData: User = {
        id:                 me.id,
        email:              me.email,
        nom:                me.nom,
        role:               me.role_name || me.role,
        pharmacie_id:       me.id_pharmacie,
        est_actif:          me.est_actif,
        confirmation_email: me.confirmation_email,
        telephone:          me.telephone,
      };

      await AsyncStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);

      if (me.id_pharmacie) {
        await rechargerDepuisApi(me.id_pharmacie);
      }

      return { success: true };

    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Code invalide',
      };
    }
  };

  // ── Inscription ───────────────────────────────────────────
  const register = async (
    nom: string,
    email: string,
    password: string,
    telephone?: string,
  ) => {
    try {
      const payload: any = { nom, email, mot_de_passe: password };
      if (telephone) payload.telephone = telephone;
      const response = await api.post('/utilisateurs', payload);
      return { success: true, user: response.data };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || "Erreur lors de l'inscription",
      };
    }
  };

  // ── Créer pharmacie ───────────────────────────────────────
  const createPharmacy = async (data: any) => {
    try {
      if (user?.pharmacie_id) {
        return { success: false, error: 'Vous avez déjà une pharmacie' };
      }

      const response  = await api.post('/pharmacies', data);
      const pharmacie = response.data;

      const meResponse = await api.get('/utilisateurs/me');
      const me = meResponse.data;

      const updatedUser = {
        ...user,
        pharmacie_id: pharmacie.id,
        role: me.role_name || me.role,
      } as User;

      await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);

      const deviseCode = data.devise || pharmacie.devise || 'MGA';
      setDevise(deviseCode);

      return { success: true, pharmacie };

    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Erreur création pharmacie',
      };
    }
  };

  // ── Renvoyer code ─────────────────────────────────────────
  const resendCode = async (email: string) => {
    try {
      await api.post('/utilisateurs/resend-code', { email });
      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || "Erreur lors de l'envoi",
      };
    }
  };

  return (
    <AuthContext.Provider value={{
      user, token, isLoading,
      login, logout, register,
      confirmEmail, resendCode, createPharmacy,
      goToLoginWithHistory,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return context;
};
