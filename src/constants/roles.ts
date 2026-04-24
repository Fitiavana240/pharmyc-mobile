// src/constants/roles.ts
export const ROLES = {
  ADMIN: 'admin',
  PROPRIETAIRE: 'proprietaire',
  VENDEUR: 'vendeur',
  CAISSIER: 'caissier',
  GESTIONNAIRE_STOCK: 'gestionnaire_stock',
} as const;

export type Role = typeof ROLES[keyof typeof ROLES];