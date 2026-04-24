// src/components/shared/StatutBadge.tsx — Pharmy-C v4.2
// ============================================================
// Badge de statut lisible : icône + label humain + couleur
// Taille compacte par défaut, variante "small" pour les listes
// ============================================================
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const STATUT_CONFIG: Record<string, {
  label: string; icon: string; color: string; bg: string;
}> = {
  // Ventes
  brouillon:               { label: 'Brouillon',  icon: 'create-outline',            color: '#64748b', bg: '#f1f5f9' },
  confirmee:               { label: 'Confirmée',  icon: 'checkmark-circle-outline',   color: '#2563eb', bg: '#eff6ff' },
  payee:                   { label: 'Payée',       icon: 'checkmark-done-circle',      color: '#16a34a', bg: '#f0fdf4' },
  annulee:                 { label: 'Annulée',     icon: 'close-circle',              color: '#dc2626', bg: '#fef2f2' },
  // Ordonnances
  en_attente:              { label: 'En attente',  icon: 'time-outline',              color: '#d97706', bg: '#fffbeb' },
  dispensee:               { label: 'Dispensée',   icon: 'checkmark-done-circle',     color: '#16a34a', bg: '#f0fdf4' },
  partiellement_dispensee: { label: 'Partielle',   icon: 'remove-circle-outline',     color: '#d97706', bg: '#fffbeb' },
  expiree:                 { label: 'Expirée',     icon: 'alert-circle',              color: '#dc2626', bg: '#fef2f2' },
  // Bons commande
  envoye:                  { label: 'Envoyé',      icon: 'paper-plane-outline',       color: '#2563eb', bg: '#eff6ff' },
  recu:                    { label: 'Reçu',        icon: 'cube',                      color: '#16a34a', bg: '#f0fdf4' },
  partiellement_recu:      { label: 'Partiel',     icon: 'git-merge-outline',         color: '#d97706', bg: '#fffbeb' },
  annule:                  { label: 'Annulé',      icon: 'close-circle',              color: '#dc2626', bg: '#fef2f2' },
  // Retours
  traite:                  { label: 'Traité',      icon: 'checkmark-circle',          color: '#16a34a', bg: '#f0fdf4' },
  en_cours:                { label: 'En cours',    icon: 'sync-outline',              color: '#2563eb', bg: '#eff6ff' },
  approuve:                { label: 'Approuvé',    icon: 'thumbs-up-outline',         color: '#16a34a', bg: '#f0fdf4' },
  rejete:                  { label: 'Rejeté',      icon: 'thumbs-down-outline',       color: '#dc2626', bg: '#fef2f2' },
  rembourse:               { label: 'Remboursé',   icon: 'cash-outline',              color: '#16a34a', bg: '#f0fdf4' },
  // Factures
  emise:                   { label: 'Émise',       icon: 'document-text-outline',     color: '#2563eb', bg: '#eff6ff' },
  avoir:                   { label: 'Avoir',       icon: 'return-down-back-outline',  color: '#7c3aed', bg: '#f5f3ff' },
  proforma:                { label: 'Proforma',    icon: 'document-outline',          color: '#0891b2', bg: '#ecfeff' },
  // Stock
  actif:                   { label: 'Actif',       icon: 'checkmark-circle',          color: '#16a34a', bg: '#f0fdf4' },
  inactif:                 { label: 'Inactif',     icon: 'pause-circle-outline',      color: '#64748b', bg: '#f1f5f9' },
  rupture:                 { label: 'Rupture',     icon: 'alert-circle',              color: '#dc2626', bg: '#fef2f2' },
};

function getConfig(statut: string) {
  return STATUT_CONFIG[statut] ?? {
    label: statut?.replace(/_/g, ' ') ?? '—',
    icon:  'ellipse-outline',
    color: '#64748b',
    bg:    '#f1f5f9',
  };
}

interface StatutBadgeProps {
  statut: string;
  size?:  'normal' | 'small' | 'large';
}

export function StatutBadge({ statut, size = 'normal' }: StatutBadgeProps) {
  const cfg     = getConfig(statut);
  const isSmall = size === 'small';
  const isLarge = size === 'large';

  const iconSize = isSmall ? 10 : isLarge ? 15 : 12;
  const fontSize = isSmall ? 10 : isLarge ? 14 : 11;
  const padH     = isSmall ?  6 : isLarge ? 12 :  8;
  const padV     = isSmall ?  2 : isLarge ?  6 :  3;
  const gap      = isSmall ?  2 : isLarge ?  5 :  4;

  return (
    <View style={[sb.badge, { backgroundColor: cfg.bg, paddingHorizontal: padH, paddingVertical: padV, gap }]}>
      <Ionicons name={cfg.icon as any} size={iconSize} color={cfg.color} />
      <Text style={[sb.label, { color: cfg.color, fontSize }]}>{cfg.label}</Text>
    </View>
  );
}

const sb = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, alignSelf: 'flex-start' },
  label: { fontWeight: '600', letterSpacing: 0.1 },
});

export function formatStatut(statut: string): string   { return getConfig(statut).label; }
export function getStatutColor(statut: string): string  { return getConfig(statut).color; }
export function getStatutBg(statut: string): string     { return getConfig(statut).bg; }