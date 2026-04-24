// src/context/DeviseContext.tsx — Pharmy-C v4.2
// ============================================================
// FIX BUG DEVISE MULTI-APPAREILS :
//   Problème : chaque appareil conservait sa propre valeur
//   AsyncStorage indépendamment. Si un appareil avait déjà "EUR"
//   en cache, il continuait à afficher EUR même après login.
//
//   Solution :
//   1. rechargerDepuisApi(pharmacieId) — appelé depuis AuthContext
//      au login → force le rechargement depuis le backend
//   2. Le DeviseContext expose rechargerDepuisApi dans son contexte
//   3. AuthContext appelle rechargerDepuisApi après login réussi
// ============================================================
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';

export interface DeviseInfo {
  code:    string;
  symbole: string;
  nom:     string;
}

export const DEVISES: DeviseInfo[] = [
  { code: 'MGA',  symbole: 'Ar',   nom: 'Ariary malgache'    },
  { code: 'USD',  symbole: '$',    nom: 'Dollar américain'   },
  { code: 'EUR',  symbole: '€',    nom: 'Euro'               },
  { code: 'GBP',  symbole: '£',    nom: 'Livre sterling'     },
  { code: 'CHF',  symbole: 'CHF',  nom: 'Franc suisse'       },
  { code: 'CAD',  symbole: 'CA$',  nom: 'Dollar canadien'    },
  { code: 'ZAR',  symbole: 'R',    nom: 'Rand sud-africain'  },
  { code: 'KES',  symbole: 'KSh',  nom: 'Shilling kényan'    },
  { code: 'XOF',  symbole: 'CFA',  nom: 'Franc CFA (UEMOA)'  },
  { code: 'XAF',  symbole: 'FCFA', nom: 'Franc CFA (CEMAC)'  },
];

export function getDeviseInfo(code: string | null | undefined): DeviseInfo {
  if (!code) return DEVISES[0];
  return DEVISES.find(d => d.code === code) ?? DEVISES[0];
}

export function formatMontant(
  amount: number | string | null | undefined,
  devise: DeviseInfo,
): string {
  if (amount === null || amount === undefined) return `0 ${devise.symbole}`;
  const n = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(n)) return `0 ${devise.symbole}`;

  if (devise.code === 'MGA') {
    return `${Math.round(n).toLocaleString('fr-FR')} ${devise.symbole}`;
  }
  if (['XOF', 'XAF'].includes(devise.code)) {
    return `${Math.round(n).toLocaleString('fr-FR')} ${devise.symbole}`;
  }
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${devise.symbole}`;
}

// ─── Contexte ────────────────────────────────────────────────
interface DeviseContextType {
  devise:              DeviseInfo;
  setDevise:           (code: string) => void;
  format:              (amount: number | string | null | undefined) => string;
  rechargerDepuisApi:  (pharmacieId: number) => Promise<void>;
}

const DeviseContext = createContext<DeviseContextType>({
  devise:             DEVISES[0],
  setDevise:          () => {},
  format:             (n) => `${n ?? 0} Ar`,
  rechargerDepuisApi: async () => {},
});

export function DeviseProvider({ children }: { children: React.ReactNode }) {
  const [devise, setDeviseState] = useState<DeviseInfo>(DEVISES[0]);

  // ── Lecture initiale depuis AsyncStorage ──────────────────
  useEffect(() => {
    AsyncStorage.getItem('pharmacie_devise').then(code => {
      if (code) setDeviseState(getDeviseInfo(code));
    });
  }, []);

  // ── setDevise : met à jour l'état ET le cache local ───────
  const setDevise = useCallback((code: string) => {
    const info = getDeviseInfo(code);
    setDeviseState(info);
    AsyncStorage.setItem('pharmacie_devise', code);
  }, []);

  // ── rechargerDepuisApi : appelé après login ───────────────
  // Force la récupération depuis le backend → écrase le cache
  const rechargerDepuisApi = useCallback(async (pharmacieId: number) => {
    try {
      const res = await api.get(`/pharmacies/${pharmacieId}`);
      const code = res.data?.devise;
      if (code) setDevise(code);
    } catch {
      // Si l'API échoue, on garde la valeur actuelle
    }
  }, [setDevise]);

  const format = useCallback(
    (amount: number | string | null | undefined) => formatMontant(amount, devise),
    [devise],
  );

  return (
    <DeviseContext.Provider value={{ devise, setDevise, format, rechargerDepuisApi }}>
      {children}
    </DeviseContext.Provider>
  );
}

export const useDevise = () => useContext(DeviseContext);