// src/utils/formatters.ts — VERSION COMPLÈTE MISE À JOUR

import AsyncStorage from '@react-native-async-storage/async-storage';
export interface DeviseInfo {
  code:    string;
  symbole: string;
  nom:     string;
}

export const DEVISES: DeviseInfo[] = [
  { code: 'MGA', symbole: 'Ar',   nom: 'Ariary malgache'    },
  { code: 'USD', symbole: '$',    nom: 'Dollar américain'   },
  { code: 'EUR', symbole: '€',    nom: 'Euro'               },
  { code: 'GBP', symbole: '£',    nom: 'Livre sterling'     },
  { code: 'CHF', symbole: 'CHF',  nom: 'Franc suisse'       },
  { code: 'CAD', symbole: 'CA$',  nom: 'Dollar canadien'    },
  { code: 'ZAR', symbole: 'R',    nom: 'Rand sud-africain'  },
  { code: 'KES', symbole: 'KSh',  nom: 'Shilling kényan'    },
  { code: 'XOF', symbole: 'CFA',  nom: 'Franc CFA (UEMOA)'  },
  { code: 'XAF', symbole: 'FCFA', nom: 'Franc CFA (CEMAC)'  },
];

export function getDeviseInfo(code: string): DeviseInfo {
  return DEVISES.find(d => d.code === code) ?? DEVISES[0];
}

// Récupérer la devise sauvegardée (appel async — usage hors composant)
export async function getDeviseSauvegardee(): Promise<DeviseInfo> {
  try {
    const code = await AsyncStorage.getItem('pharmacie_devise');
    return getDeviseInfo(code || 'MGA');
  } catch {
    return DEVISES[0];
  }
}


// ─────────────────────────────────────────────────────────────
// FORMATAGE MONÉTAIRE
// ─────────────────────────────────────────────────────────────

/**
 
 * @param amount  Montant numérique ou string
 * @param devise  Objet DeviseInfo (défaut : MGA)
*/
export function formatMontant(
  amount: number | string | null | undefined,
  devise: DeviseInfo = DEVISES[0],
): string {
  if (amount === null || amount === undefined || amount === '') {
    return `0 ${devise.symbole}`;
  }
  const n = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(n)) return `0 ${devise.symbole}`;

  // Devises sans décimales (entier)
  const sansDecimales = ['MGA', 'XOF', 'XAF', 'KES', 'ZAR'];
  if (sansDecimales.includes(devise.code)) {
    const entier = Math.round(n).toLocaleString('fr-FR');
    return `${entier} ${devise.symbole}`;
  }

  // Devises avec symbole avant (USD, CAD)
  const symbolePrefixe = ['USD', 'CAD', 'GBP'];
  if (symbolePrefixe.includes(devise.code)) {
    const formatted = n.toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${devise.symbole}${formatted}`;
  }

  // Autres (EUR, CHF...) : symbole après
  const formatted = n.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${devise.symbole}`;
}

export function formatCurrency(
  amount: number | string | null | undefined,
  devise: DeviseInfo | string = 'Ar',
): string {
  if (amount === null || amount === undefined || amount === '') {
    const sym = typeof devise === 'string' ? devise : devise.symbole;
    return `0 ${sym}`;
  }
  const n = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(n)) {
    const sym = typeof devise === 'string' ? devise : devise.symbole;
    return `0 ${sym}`;
  }

  // Objet DeviseInfo → déléguer à formatMontant
  if (typeof devise === 'object' && 'code' in devise) {
    return formatMontant(n, devise);
  }

  // String simple (ancien comportement)
  return `${Math.round(n).toLocaleString('fr-FR')} ${devise}`;
}


export function formatDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('fr-FR', {
      day:   '2-digit',
      month: '2-digit',
      year:  'numeric',
    });
  } catch {
    return String(dateStr);
  }
}


export function formatDateTime(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('fr-FR', {
      day:    '2-digit',
      month:  '2-digit',
      year:   'numeric',
      hour:   '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(dateStr);
  }
}

/**
 * Formate une heure seule en HH:MM.
 */
export function formatHeure(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}


export function formatDateRelative(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return '—';
    const diff = Date.now() - d.getTime();
    const minutes = Math.floor(diff / 60000);
    const heures  = Math.floor(diff / 3600000);
    const jours   = Math.floor(diff / 86400000);

    if (minutes < 1)  return 'À l\'instant';
    if (minutes < 60) return `il y a ${minutes} min`;
    if (heures  < 24) return `il y a ${heures}h`;
    if (jours   === 1) return 'Hier';
    if (jours   < 7)  return `il y a ${jours} jours`;
    if (jours   < 30) return `il y a ${Math.floor(jours / 7)} sem.`;
    return formatDate(d);
  } catch {
    return '—';
  }
}


export function formatExpiration(dateStr?: string | null): {
  texte:   string;
  couleur: string;
  urgente: boolean;
} {
  if (!dateStr) return { texte: '—', couleur: '#7f8c8d', urgente: false };
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return { texte: '—', couleur: '#7f8c8d', urgente: false };

    const maintenant = new Date();
    const diffJours  = Math.floor((d.getTime() - maintenant.getTime()) / 86400000);

    if (diffJours < 0) {
      return { texte: `Expiré (${formatDate(dateStr)})`, couleur: '#e74c3c', urgente: true };
    }
    if (diffJours === 0) {
      return { texte: 'Expire aujourd\'hui !', couleur: '#e74c3c', urgente: true };
    }
    if (diffJours <= 7) {
      return { texte: `Dans ${diffJours} jour(s)`, couleur: '#e74c3c', urgente: true };
    }
    if (diffJours <= 30) {
      return { texte: `Dans ${diffJours} jours`, couleur: '#e67e22', urgente: true };
    }
    return { texte: formatDate(dateStr), couleur: '#27ae60', urgente: false };
  } catch {
    return { texte: '—', couleur: '#7f8c8d', urgente: false };
  }
}


// ─────────────────────────────────────────────────────────────
// FORMATAGE STATUTS
// ─────────────────────────────────────────────────────────────

export function formatStatut(statut: string): string {
  const map: Record<string, string> = {
    // Ventes
    brouillon:               'Brouillon',
    confirmee:               'Confirmée',
    payee:                   'Payée',
    annulee:                 'Annulée',
    // Ordonnances
    en_attente:              'En attente',
    dispensee:               'Dispensée',
    partiellement_dispensee: 'Partiel',
    expiree:                 'Expirée',
    // Bons de commande / retours
    approuve:                'Approuvé',
    rejete:                  'Rejeté',
    rembourse:               'Remboursé',
    envoye:                  'Envoyé',
    recu:                    'Reçu',
    partiellement_recu:      'Partiel',
    // Factures
    emise:                   'Émise',
    avoir:                   'Avoir',
    proforma:                'Proforma',
    // Stock
    actif:                   'Actif',
    inactif:                 'Inactif',
    rupture:                 'Rupture',
  };
  return map[statut] ?? statut;
}

export function getStatutColor(statut: string): string {
  const map: Record<string, string> = {
    // Vert — finalisé
    payee:      '#27ae60',
    recu:       '#27ae60',
    dispensee:  '#27ae60',
    approuve:   '#27ae60',
    rembourse:  '#27ae60',
    actif:      '#27ae60',
    // Bleu — en cours
    confirmee:  '#3498db',
    envoye:     '#3498db',
    emise:      '#3498db',
    en_attente: '#3498db',
    proforma:   '#3498db',
    // Orange — partiel / attention
    partiellement_recu:      '#e67e22',
    partiellement_dispensee: '#e67e22',
    brouillon:               '#7f8c8d',
    // Rouge — problème
    annulee:  '#e74c3c',
    rejete:   '#e74c3c',
    expiree:  '#e74c3c',
    rupture:  '#e74c3c',
    inactif:  '#e74c3c',
    avoir:    '#9b59b6',
  };
  return map[statut] ?? '#7f8c8d';
}


// ─────────────────────────────────────────────────────────────
// FORMATAGE DIVERS
// ─────────────────────────────────────────────────────────────

/**
 * Formate un numéro de téléphone pour l'affichage.
 * Ex : "+261341234567" → "+261 34 12 345 67"
 *      "034 12 345 67" → "034 12 345 67" (déjà formaté)
 */
export function formatTelephone(tel?: string | null): string {
  if (!tel) return '—';
  const clean = tel.replace(/\s/g, '');

  // Format Madagascar : +261XXXXXXXXX
  if (clean.startsWith('+261') && clean.length === 13) {
    const local = clean.slice(4);  // 9 chiffres
    return `+261 ${local.slice(0, 2)} ${local.slice(2, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  }
  // Numéro local Madagascar (0XX)
  if (clean.startsWith('0') && clean.length === 10) {
    return `${clean.slice(0, 3)} ${clean.slice(3, 5)} ${clean.slice(5, 8)} ${clean.slice(8)}`;
  }
  // Autres : afficher tel quel
  return tel;
}

/**
 * Formate un pourcentage.
 * Ex : formatPourcentage(12.5) → "12,5 %"
 *      formatPourcentage(0.75, true) → "75 %"  (si valeur décimale 0-1)
 */
export function formatPourcentage(
  valeur: number | null | undefined,
  estDecimale = false,
): string {
  if (valeur === null || valeur === undefined || isNaN(valeur)) return '—';
  const pct = estDecimale ? valeur * 100 : valeur;
  return `${pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
}

/**
 * Formate une quantité de stock avec l'unité.
 * Ex : formatQuantite(5, 'boîtes') → "5 boîtes"
 *      formatQuantite(1, 'boîte')  → "1 boîte"
 */
export function formatQuantite(
  quantite: number | null | undefined,
  unite = 'unité',
  unitePluriel?: string,
): string {
  if (quantite === null || quantite === undefined) return '—';
  const pluriel = unitePluriel ?? `${unite}s`;
  return `${quantite.toLocaleString('fr-FR')} ${quantite > 1 ? pluriel : unite}`;
}

/**
 * Formate un code (produit, vente, etc.) pour l'affichage.
 * Ex : formatCode('PRD-001234') → "PRD-001234"
 */
export function formatCode(code?: string | null): string {
  return code ?? '—';
}

/**
 * Tronque un texte long avec "..." si nécessaire.
 */
export function truncate(texte?: string | null, maxLength = 50): string {
  if (!texte) return '—';
  if (texte.length <= maxLength) return texte;
  return `${texte.slice(0, maxLength)}…`;
}

/**
 * Capitalise la première lettre.
 * Ex : "pharmacie centrale" → "Pharmacie centrale"
 */
export function capitaliser(texte?: string | null): string {
  if (!texte) return '';
  return texte.charAt(0).toUpperCase() + texte.slice(1).toLowerCase();
}

/**
 * Formate un montant en ajoutant le signe + ou -.
 * Utile pour les mouvements de stock.
 */
export function formatMouvement(
  quantite: number,
  unite = 'boîtes',
): { texte: string; couleur: string } {
  const abs = Math.abs(quantite);
  if (quantite > 0) {
    return { texte: `+${abs} ${unite}`, couleur: '#27ae60' };
  }
  if (quantite < 0) {
    return { texte: `−${abs} ${unite}`, couleur: '#e74c3c' };
  }
  return { texte: `0 ${unite}`, couleur: '#7f8c8d' };
}