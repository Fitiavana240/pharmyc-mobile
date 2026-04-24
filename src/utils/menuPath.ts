// src/utils/menuPath.ts — Pharmy-C v4.1 CORRIGÉ
export const MENU_ROUTE_MAP: Record<string, string> = {
  // Routes principales
  '/dashboard':          '/(app)/dashboard',
  '/produits':           '/(app)/produits',
  '/ventes':             '/(app)/ventes',
  '/clients':            '/(app)/clients',
  '/employes':           '/(app)/employes',
  '/entrees_stock':      '/(app)/entrees-stock',
  '/sorties_stock':      '/(app)/sorties-stock',
  '/commandes':          '/(app)/commandes',
  '/historique':         '/(app)/historique',
  '/notifications':      '/(app)/notifications',
  '/mon-compte':         '/(app)/mon-compte',
  '/fournisseurs':       '/(app)/fournisseurs',
  '/bons_commande':      '/(app)/bons-commande',
  '/ordonnances':        '/(app)/ordonnances',
  '/retours':            '/(app)/retours',
  '/factures':           '/(app)/factures',
  '/rapports':           '/(app)/rapports',
  '/messages':           '/(app)/messages',
  '/abonnements':        '/(app)/abonnements',
  // Admin
  '/admin':              '/(app)/admin',
  '/admin/alertes':      '/(app)/admin/alertes',
  '/admin/employes':     '/(app)/admin/employes',
  '/admin/fournisseurs': '/(app)/admin/fournisseurs',
  '/admin/historique':   '/(app)/admin/historique',
  '/admin/pharmacies':   '/(app)/admin/pharmacies',
  '/admin/messages':     '/(app)/admin/messages',
  // Redirections spéciales
  '/pharmacies':         '/(app)/mon-compte',
  '/utilisateurs':       '/(app)/employes',
  '/roles':              '/(app)/mon-compte',
  '/menus':              '/(app)/mon-compte',
};

export function resolveMenuPath(backendPath: string): string | null {
  return MENU_ROUTE_MAP[backendPath] ?? null;
}

export function getMenuIcon(menuName: string): string {
  const n = menuName.toLowerCase();
  if (n.includes('dashboard') || n.includes('accueil')) return 'home';
  if (n.includes('pharmacie')) return 'business';
  if (n.includes('utilisateur') || n.includes('employé') || n.includes('employe')) return 'people';
  if (n.includes('produit')) return 'cube';
  if (n.includes('entrée') || n.includes('entree')) return 'arrow-down-circle';
  if (n.includes('sortie')) return 'arrow-up-circle';
  if (n.includes('vente')) return 'cart';
  if (n.includes('client')) return 'person';
  if (n.includes('fournisseur')) return 'business-outline';
  if (n.includes('bon') && n.includes('commande')) return 'document-text';
  if (n.includes('ordonnance')) return 'medkit';
  if (n.includes('retour')) return 'return-down-back';
  if (n.includes('facture')) return 'receipt';
  if (n.includes('rapport') || n.includes('statistique')) return 'bar-chart';
  if (n.includes('historique')) return 'time';
  if (n.includes('notification')) return 'notifications';
  if (n.includes('message') || n.includes('chat')) return 'chatbubbles';
  if (n.includes('compte')) return 'person-circle';
  if (n.includes('rôle') || n.includes('role')) return 'shield';
  if (n.includes('menu')) return 'menu';
  return 'grid-outline';
}