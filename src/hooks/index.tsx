// src/hooks/index.ts — Pharmy-C v4.1
// ============================================================
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { produitService }      from '../services/produitService';
import { clientService }       from '../services/clientService';
import { venteService }        from '../services/venteService';
import { fournisseurService }  from '../services/fournisseurService';
import { notificationService } from '../services/notificationService';
import { rapportService }      from '../services/rapportService';
import { utilisateurService }  from '../services/utilisateurService';
import { bonCommandeService }  from '../services/bonCommandeService';
import { ordonnanceService }   from '../services/ordonnanceService';   // FIX
import { factureService }      from '../services/factureService';
import { stockService }        from '../services/stockService';

// FIX : type simple { data: any } au lieu d'AxiosResponse
const getData = (r: { data: any }) => r.data;

// ── Clés de cache ────────────────────────────────────────────
export const QUERY_KEYS = {
  produits:      'produits',
  produit:       'produit',
  clients:       'clients',
  client:        'client',
  ventes:        'ventes',
  vente:         'vente',
  fournisseurs:  'fournisseurs',
  bonsCommande:  'bonsCommande',
  ordonnances:   'ordonnances',
  factures:      'factures',
  notifications: 'notifications',
  dashboard:     'dashboard',
  employes:      'employes',
  entrees:       'entrees',
  sorties:       'sorties',
} as const;

const STALE_5MIN  = 1000 * 60 * 5;
const STALE_1MIN  = 1000 * 60 * 1;
const STALE_30SEC = 1000 * 30;

// ── Produits ─────────────────────────────────────────────────
export const useProduits = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.produits, params],
    queryFn:   () => produitService.getProduits(params).then(getData),
    staleTime: STALE_5MIN,
  });

export const useProduit = (id: number | null) =>
  useQuery({
    queryKey:  [QUERY_KEYS.produit, id],
    queryFn:   () => produitService.getProduit(id!).then(getData),
    enabled:   !!id,
    staleTime: STALE_5MIN,
  });

export const useLowStock = () =>
  useQuery({
    queryKey:  [QUERY_KEYS.produits, 'low-stock'],
    queryFn:   () => produitService.getLowStock().then(getData),
    staleTime: STALE_1MIN,
  });

// ── Clients ──────────────────────────────────────────────────
export const useClients = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.clients, params],
    queryFn:   () => clientService.getClients(params).then(getData),
    staleTime: STALE_5MIN,
  });

export const useClient = (id: number | null) =>
  useQuery({
    queryKey:  [QUERY_KEYS.client, id],
    queryFn:   () => clientService.getClient(id!).then(getData),
    enabled:   !!id,
    staleTime: STALE_5MIN,
  });

// ── Ventes ───────────────────────────────────────────────────
export const useVentes = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.ventes, params],
    queryFn:   () => venteService.getVentes(params).then(getData),
    staleTime: STALE_1MIN,
  });

export const useVente = (id: number | null) =>
  useQuery({
    queryKey:  [QUERY_KEYS.vente, id],
    queryFn:   () => venteService.getVente(id!).then(getData),
    enabled:   !!id,
    staleTime: STALE_1MIN,
  });

// ── Fournisseurs ─────────────────────────────────────────────
export const useFournisseurs = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.fournisseurs, params],
    queryFn:   () => fournisseurService.getFournisseurs(params).then(getData),
    staleTime: STALE_5MIN,
  });

// ── Bons de commande ─────────────────────────────────────────
export const useBonsCommande = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.bonsCommande, params],
    queryFn:   () => bonCommandeService.getBonsCommande(params).then(getData),
    staleTime: STALE_1MIN,
  });

// ── Ordonnances — FIX : ordonnanceService (pas 'ordonnances') ─
export const useOrdonnances = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.ordonnances, params],
    queryFn:   () => ordonnanceService.getOrdonnances(params).then(getData),
    staleTime: STALE_1MIN,
  });

// ── Factures ─────────────────────────────────────────────────
export const useFactures = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.factures, params],
    queryFn:   () => factureService.getFactures(params).then(getData),
    staleTime: STALE_1MIN,
  });

// ── Notifications ─────────────────────────────────────────────
export const useNotifications = (params?: {
  non_lues?: boolean;
  skip?:     number;
  limit?:    number;
}) =>
  useQuery({
    queryKey:        [QUERY_KEYS.notifications, params],
    queryFn:         () => notificationService.getNotifications(params).then(getData),
    staleTime:       STALE_30SEC,
    refetchInterval: STALE_30SEC,
  });

// ── Dashboard ────────────────────────────────────────────────
export const useDashboard = (enabled = true) =>
  useQuery({
    queryKey:  [QUERY_KEYS.dashboard],
    queryFn:   () => rapportService.getDashboard().then(getData),
    staleTime: STALE_1MIN,
    enabled,
  });

// ── Employés ─────────────────────────────────────────────────
export const useEmployes = () =>
  useQuery({
    queryKey:  [QUERY_KEYS.employes],
    queryFn:   () => utilisateurService.getEmployes().then(getData),
    staleTime: STALE_5MIN,
  });

export const useEmploye = (id: number | null) =>
  useQuery({
    queryKey:  [QUERY_KEYS.employes, id],
    queryFn:   () => utilisateurService.getEmploye(id!).then(getData),
    enabled:   !!id,
    staleTime: STALE_5MIN,
  });

// ── Entrées / Sorties stock ──────────────────────────────────
export const useEntrees = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.entrees, params],
    queryFn:   () => stockService.getEntrees(params).then(getData),
    staleTime: STALE_1MIN,
  });

export const useSorties = (params?: any) =>
  useQuery({
    queryKey:  [QUERY_KEYS.sorties, params],
    queryFn:   () => stockService.getSorties(params).then(getData),
    staleTime: STALE_1MIN,
  });

// ── Mutations (invalident le cache après succès) ─────────────

export const useCreateVente = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => venteService.creerCommande(data),
    onSuccess:  () => qc.invalidateQueries({ queryKey: [QUERY_KEYS.ventes] }),
  });
};

export const useCreateProduit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => produitService.createProduit(data),
    onSuccess:  () => qc.invalidateQueries({ queryKey: [QUERY_KEYS.produits] }),
  });
};

export const useUpdateProduit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      produitService.updateProduit(id, data),
    onSuccess:  () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEYS.produits] });
      qc.invalidateQueries({ queryKey: [QUERY_KEYS.produit] });
    },
  });
};

export const useDeleteProduit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => produitService.deleteProduit(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: [QUERY_KEYS.produits] }),
  });
};

export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({
    // notificationService.markAsRead existe bien dans notificationService.ts
    mutationFn: (id: number) => notificationService.markAsRead(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: [QUERY_KEYS.notifications] }),
  });
};

export const useMarkAllNotificationsRead = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, void>({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess:  () => qc.invalidateQueries({ queryKey: [QUERY_KEYS.notifications] }),
  });
};