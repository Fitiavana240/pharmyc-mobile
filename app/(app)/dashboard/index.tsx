// app/(app)/dashboard.tsx — Pharmy-C v4.2

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  RefreshControl, ActivityIndicator, TouchableOpacity,
  Vibration, AppState,
} from 'react-native';
import { Redirect, useRouter }   from 'expo-router';
import { Ionicons }    from '@expo/vector-icons';
import { useAuth }     from '../../../src/context/AuthContext';
import { menuService } from '../../../src/services/menuService';
import { rapportService }      from '../../../src/services/rapportService';
import { notificationService } from '../../../src/services/notificationService';
import { messageService }      from '../../../src/services/messageService';
import { ROLES }               from '../../../src/constants/roles';
import { MENU_ROUTE_MAP, getMenuIcon } from '../../../src/utils/menuPath';
import { Menu }    from '../../../src/types';
import { COLORS }  from '../../../src/constants/colors';
import { useDevise } from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

// ─── Son (optionnel) ─────────────────────────────────────────
let Audio: any = null;
try { Audio = require('expo-av').Audio; } catch {}

let ExpNotif: any = null;
try {
  ExpNotif = require('expo-notifications');
  ExpNotif.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: true,
    }),
  });
} catch {}

async function alerteNotification(priorite = 1) {
  if (priorite >= 3) Vibration.vibrate([0, 200, 100, 200, 100, 200]);
  else               Vibration.vibrate(150);

  if (Audio) {
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: false });
      const { sound } = await Audio.Sound.createAsync(
        { uri: 'https://actions.google.com/sounds/v1/alarms/beep_short.ogg' },
        { shouldPlay: true, volume: priorite >= 3 ? 1.0 : 0.65 },
      );
      sound.setOnPlaybackStatusUpdate((s: any) => {
        if (s.didJustFinish) sound.unloadAsync();
      });
    } catch {}
  }
  if (ExpNotif) {
    try {
      await ExpNotif.scheduleNotificationAsync({
        content: {
          title: priorite >= 3 ? '🚨 Alerte urgente — Pharmy-C' : '🔔 Pharmy-C',
          body: 'Nouvelles notifications. Touchez pour voir.', sound: true,
        },
        trigger: null,
      });
    } catch {}
  }
}

// ─── Types ───────────────────────────────────────────────────
interface Stats {
  ca_jour: number; ca_mois: number;
  nb_ventes_jour: number; nb_ventes_mois: number;
  stock_faible: number; produits_expiration_proche: number;
  produits_rupture: number; ticket_moyen_jour: number;
  nb_ventes_confirmees: number;
  notificationsNonLues: number; messagesNonLus: number;
  dernierIdNotif: number; hasUrgent: boolean;
}
const INIT: Stats = {
  ca_jour: 0, ca_mois: 0, nb_ventes_jour: 0, nb_ventes_mois: 0,
  stock_faible: 0, produits_expiration_proche: 0,
  produits_rupture: 0, ticket_moyen_jour: 0, nb_ventes_confirmees: 0,
  notificationsNonLues: 0, messagesNonLus: 0,
  dernierIdNotif: 0, hasUrgent: false,
};

// ─── Accès rapides par rôle ───────────────────────────────────
const SHORTCUTS_BY_ROLE: Record<string, { key: string; label: string; icon: string; path: string }[]> = {
  vendeur: [
    { key: 'v',  label: 'Mes ventes',   icon: 'cart',         path: '/(app)/ventes'      },
    { key: 'c',  label: 'Clients',      icon: 'person',       path: '/(app)/clients'     },
    { key: 'o',  label: 'Ordonnances',  icon: 'medkit',       path: '/(app)/ordonnances' },
    { key: 'f',  label: 'Factures',     icon: 'receipt',      path: '/(app)/factures'    },
    { key: 'r',  label: 'Rapports',     icon: 'bar-chart',    path: '/(app)/rapports'    },
    { key: 'h',  label: 'Historique',   icon: 'time',         path: '/(app)/historique'  },
  ],
  caissier: [
    { key: 'v',  label: 'À encaisser',  icon: 'cash',         path: '/(app)/ventes'      },
    { key: 'f',  label: 'Factures',     icon: 'receipt',      path: '/(app)/factures'    },
    { key: 'c',  label: 'Clients',      icon: 'person',       path: '/(app)/clients'     },
    { key: 'h',  label: 'Historique',   icon: 'time',         path: '/(app)/historique'  },
  ],
  gestionnaire_stock: [
    { key: 'p',  label: 'Produits',     icon: 'cube',              path: '/(app)/produits'       },
    { key: 'e',  label: 'Entrées',      icon: 'arrow-down-circle', path: '/(app)/entrees-stock'  },
    { key: 's',  label: 'Sorties',      icon: 'arrow-up-circle',   path: '/(app)/sorties-stock'  },
    { key: 'fo', label: 'Fournisseurs', icon: 'business-outline',  path: '/(app)/fournisseurs'   },
    { key: 'bc', label: 'Bons cde',     icon: 'document-text',     path: '/(app)/bons-commande'  },
    { key: 'r',  label: 'Stock',        icon: 'bar-chart',         path: '/(app)/rapports'       },
  ],
  default: [
    { key: 'p',  label: 'Produits',     icon: 'cube',              path: '/(app)/produits'       },
    { key: 'v',  label: 'Ventes',       icon: 'cart',              path: '/(app)/ventes'         },
    { key: 'c',  label: 'Clients',      icon: 'person',            path: '/(app)/clients'        },
    { key: 'e',  label: 'Entrées',      icon: 'arrow-down-circle', path: '/(app)/entrees-stock'  },
    { key: 'o',  label: 'Ordonnances',  icon: 'medkit',            path: '/(app)/ordonnances'    },
    { key: 'r',  label: 'Rapports',     icon: 'bar-chart',         path: '/(app)/rapports'       },
  ],
};

const POLL_MS = 30_000;

// ═════════════════════════════════════════════════════════════
export default function DashboardScreen() {
  const { format } = useDevise();
  const { user }   = useAuth();
  const router     = useRouter();
  const history    = useNavigationHistory();

  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [menus,      setMenus]      = useState<Menu[]>([]);
  const [stats,      setStats]      = useState<Stats>(INIT);

  const appState       = useRef(AppState.currentState);
  const pollRef        = useRef<any>(null);
  const premiereCharge = useRef(true);

  const role            = user?.role ?? '';
  const isProprietaire  = role === ROLES.PROPRIETAIRE || role === ROLES.ADMIN;
  const isVendeur       = role === ROLES.VENDEUR;
  const isCaissier      = role === ROLES.CAISSIER;
  const isGestionnaire  = role === 'gestionnaire_stock';
  const hasVentes       = isProprietaire || isVendeur || isCaissier;
  const hasStock        = isProprietaire || isGestionnaire;

  // Redirection si admin
  if (role === ROLES.ADMIN) {
    return <Redirect href="/(app)/admin" />;
  }
  // Permissions notifications
  useEffect(() => {
    if (!ExpNotif) return;
    ExpNotif.requestPermissionsAsync().catch(() => {});
  }, []);

  // ── Chargement ──────────────────────────────────────────
  const load = useCallback(async (silencieux = false) => {
    try {
      const [menusRes, statsRes, notifRes, convRes] = await Promise.allSettled([
        menuService.getMyMenus(),
        isVendeur || isCaissier || isGestionnaire
          ? rapportService.getDashboard()   // stats limitées selon le rôle
          : isProprietaire
          ? rapportService.getDashboard()
          : Promise.resolve(null),
        notificationService.getNotifications({ non_lues: true, limit: 50 }),
        messageService.getConversations(),
      ]);

      // Menus
      if (menusRes.status === 'fulfilled' && menusRes.value) {
        const v = menusRes.value as any;
        setMenus(Array.isArray(v) ? v : (v?.data ?? []));
      }

      // Stats dashboard
      if (statsRes.status === 'fulfilled' && statsRes.value) {
        const ax = statsRes.value as any;
        const s  = ax?.data ?? ax;
        if (s && 'ca_jour' in s) {
          setStats(prev => ({
            ...prev,
            ca_jour:                    Number(s.ca_jour                    ?? 0),
            ca_mois:                    Number(s.ca_mois                    ?? 0),
            nb_ventes_jour:             Number(s.nb_ventes_jour             ?? 0),
            nb_ventes_mois:             Number(s.nb_ventes_mois             ?? 0),
            stock_faible:               Number(s.stock_faible               ?? 0),
            produits_expiration_proche: Number(s.produits_expiration_proche ?? 0),
            produits_rupture:           Number(s.produits_rupture           ?? 0),
            ticket_moyen_jour:          Number(s.ticket_moyen_jour          ?? 0),
            nb_ventes_confirmees:       Number(s.nb_ventes_confirmees       ?? 0),
          }));
        }
      }

      // Notifications — détecter nouvelles
      if (notifRes.status === 'fulfilled' && notifRes.value) {
        const raw   = notifRes.value as any;
        const liste = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
        const count = liste.length;
        const maxId = liste.length ? Math.max(...liste.map((n: any) => n.id ?? 0)) : 0;
        const urgent = liste.some((n: any) =>
          (n.priorite ?? 1) >= 3 || n.type_notif === 'rupture_stock',
        );
        setStats(prev => {
          const isNew = !premiereCharge.current && !silencieux && maxId > prev.dernierIdNotif && count > 0;
          if (isNew) {
            const maxPrio = liste
              .filter((n: any) => n.id > prev.dernierIdNotif)
              .reduce((m: number, n: any) => Math.max(m, n.priorite ?? 1), 1);
            alerteNotification(maxPrio);
          }
          return { ...prev, notificationsNonLues: count, dernierIdNotif: Math.max(prev.dernierIdNotif, maxId), hasUrgent: urgent };
        });
      }

      // Messages non-lus
      if (convRes.status === 'fulfilled' && convRes.value) {
        const raw  = convRes.value as any;
        const data = raw?.data ?? raw;
        const total = Array.isArray(data) ? data.reduce((s: number, c: any) => s + (c.non_lus ?? 0), 0) : 0;
        setStats(prev => {
          const isNew = !premiereCharge.current && !silencieux && total > prev.messagesNonLus;
          if (isNew) alerteNotification(1);
          return { ...prev, messagesNonLus: total };
        });
      }

      premiereCharge.current = false;
    } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, [user]);

  useEffect(() => { load(true); }, [load]);

  useEffect(() => {
    pollRef.current = setInterval(() => {
      if (appState.current === 'active') load(false);
    }, POLL_MS);
    const sub = AppState.addEventListener('change', state => {
      appState.current = state;
      if (state === 'active') load(false);
    });
    return () => { if (pollRef.current) clearInterval(pollRef.current); sub.remove(); };
  }, [load]);

  const onRefresh = useCallback(() => { setRefreshing(true); load(true); }, [load]);

  const navigateTo = (path: string) => {
    const r = MENU_ROUTE_MAP[path];
    if (r) history.push((r.startsWith('/') && !r.startsWith('/(') ? `/(app)${r}` : r) as any);
  };

  // Accès rapides : menus backend prioritaires, sinon selon le rôle
  const menusValides = menus.filter(m => MENU_ROUTE_MAP[m.path] != null);
  const accesRapides = menusValides.filter(m => m.path !== '/dashboard').slice(0, 6);
  const shortcutsFallback = SHORTCUTS_BY_ROLE[role] ?? SHORTCUTS_BY_ROLE.default;
  const totalBadge  = stats.notificationsNonLues + stats.messagesNonLus;

  if (loading) return (
    <View style={ds.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  // ─── KPIs selon le rôle ────────────────────────────────
  const kpis = isVendeur ? [
    { icon: 'cash-outline',   bg: '#e8f8f5', val: format(stats.ca_jour),        label: 'Mon CA aujourd\'hui', color: COLORS.primary, nav: '/(app)/ventes'   },
    { icon: 'cart-outline',   bg: '#ebf5fb', val: String(stats.nb_ventes_jour), label: 'Mes ventes du jour',  color: COLORS.info,    nav: '/(app)/ventes'   },
  ] : isCaissier ? [
    { icon: 'cash-outline',   bg: '#e8f8f5', val: format(stats.ca_jour),              label: 'CA encaissé auj.',    color: COLORS.primary, nav: '/(app)/ventes'   },
    { icon: 'clipboard',      bg: '#eff6ff', val: String(stats.nb_ventes_confirmees), label: 'Ventes à encaisser',  color: COLORS.info,    nav: '/(app)/ventes'   },
  ] : isGestionnaire ? [
    { icon: 'alert-circle',   bg: '#fde8e8', val: String(stats.produits_rupture),           label: 'Ruptures',          color: COLORS.danger,  nav: '/(app)/produits' },
    { icon: 'warning',        bg: '#fef3e2', val: String(stats.stock_faible),               label: 'Stocks faibles',    color: COLORS.warning, nav: '/(app)/produits' },
    { icon: 'time',           bg: '#fef3e2', val: String(stats.produits_expiration_proche), label: 'Exp. proches',      color: COLORS.warning, nav: '/(app)/produits' },
    { icon: 'cube',           bg: '#e8f8f5', val: '→',                                      label: 'Voir les produits', color: COLORS.primary, nav: '/(app)/produits' },
  ] : /* propriétaire/admin */ [
    { icon: 'cash-outline',        bg: '#e8f8f5', val: format(stats.ca_jour),          label: "CA aujourd'hui", color: COLORS.primary, nav: '/(app)/ventes'   },
    { icon: 'cart-outline',        bg: '#ebf5fb', val: String(stats.nb_ventes_jour),   label: 'Ventes du jour', color: COLORS.info,    nav: '/(app)/ventes'   },
    { icon: 'trending-up-outline', bg: '#f4ecf7', val: format(stats.ca_mois),          label: 'CA ce mois',     color: '#9b59b6',      nav: '/(app)/rapports' },
    { icon: 'receipt-outline',     bg: '#fef9e7', val: format(stats.ticket_moyen_jour),label: 'Ticket moyen',   color: COLORS.warning, nav: '/(app)/rapports' },
  ];

  return (
    <ScrollView
      style={ds.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh}
          colors={[COLORS.primary]} tintColor={COLORS.primary} />
      }
    >
      {/* ── Header ── */}
      <View style={ds.topBar}>
        <View>
          <Text style={ds.greeting}>
            {isVendeur ? 'Mes ventes — ' : isCaissier ? 'Caisse — ' : isGestionnaire ? 'Stock — ' : 'Bonjour, '}
          </Text>
          <Text style={ds.userName}>{user?.nom ?? 'Utilisateur'} 👋</Text>
        </View>
        <View style={ds.topActions}>
          {/* Messages */}
          <TouchableOpacity style={ds.iconBtn} onPress={() => history.push('/(app)/messages')}>
            <Ionicons name="chatbubbles-outline" size={24} color={COLORS.secondary} />
            {stats.messagesNonLus > 0 && (
              <View style={[ds.badge, { backgroundColor: COLORS.primary }]}>
                <Text style={ds.badgeText}>{stats.messagesNonLus > 9 ? '9+' : stats.messagesNonLus}</Text>
              </View>
            )}
          </TouchableOpacity>
          {/* Notifications */}
          <TouchableOpacity style={ds.iconBtn} onPress={() => history.push('/(app)/notifications')}>
            <Ionicons
              name={stats.notificationsNonLues > 0 ? 'notifications' : 'notifications-outline'}
              size={24}
              color={stats.hasUrgent ? COLORS.danger : COLORS.secondary}
            />
            {stats.notificationsNonLues > 0 && (
              <View style={[ds.badge, { backgroundColor: stats.hasUrgent ? COLORS.danger : COLORS.primary }]}>
                <Text style={ds.badgeText}>{stats.notificationsNonLues > 9 ? '9+' : stats.notificationsNonLues}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Bannière rôle vendeur ── */}
      {isVendeur && (
        <View style={ds.roleBanner}>
          <Ionicons name="person-circle" size={22} color={COLORS.primary} />
          <Text style={ds.roleBannerText}>
            Vous voyez uniquement vos propres ventes
          </Text>
        </View>
      )}

      {/* ── Bannière rôle caissier ── */}
      {isCaissier && (
        <View style={[ds.roleBanner, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
          <Ionicons name="cash" size={22} color={COLORS.info} />
          <Text style={[ds.roleBannerText, { color: COLORS.info }]}>
            Vue caissier — ventes confirmées à encaisser
          </Text>
        </View>
      )}

      {/* ── Bannière urgente (rupture stock) ── */}
      {stats.hasUrgent && (
        <TouchableOpacity style={ds.urgentBanner} onPress={() => history.push('/(app)/notifications' as any)}>
          <View style={ds.urgentIcon}><Ionicons name="alert-circle" size={22} color="#fff" /></View>
          <View style={{ flex: 1 }}>
            <Text style={ds.urgentTitle}>Alerte urgente</Text>
            <Text style={ds.urgentSub}>
              {stats.produits_rupture > 0
                ? `${stats.produits_rupture} produit${stats.produits_rupture > 1 ? 's' : ''} en rupture`
                : 'Consultez vos notifications'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#fff" />
        </TouchableOpacity>
      )}

      {/* ── KPIs ── */}
      <View style={ds.kpiGrid}>
        {kpis.map(k => (
          <TouchableOpacity key={k.label} style={ds.kpiCard} onPress={() => history.push(k.nav as any)}>
            <View style={[ds.kpiIcon, { backgroundColor: k.bg }]}>
              <Ionicons name={k.icon as any} size={22} color={k.color} />
            </View>
            <Text style={[ds.kpiValue, { color: k.color }]}>{k.val}</Text>
            <Text style={ds.kpiLabel}>{k.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Alertes stock normales (propriétaire + gestionnaire) ── */}
      {hasStock && !stats.hasUrgent &&
        (stats.stock_faible > 0 || stats.produits_expiration_proche > 0) && (
        <TouchableOpacity style={ds.alertBanner} onPress={() => history.push('/(app)/notifications' as any)}>
          <Ionicons name="warning" size={20} color={COLORS.warning} />
          <View style={{ flex: 1 }}>
            <Text style={ds.alertTitle}>Alertes stock</Text>
            <Text style={ds.alertSub}>
              {[
                stats.stock_faible               > 0 && `${stats.stock_faible} stock${stats.stock_faible > 1 ? 's' : ''} faible${stats.stock_faible > 1 ? 's' : ''}`,
                stats.produits_expiration_proche > 0 && `${stats.produits_expiration_proche} expiration${stats.produits_expiration_proche > 1 ? 's' : ''} proche${stats.produits_expiration_proche > 1 ? 's' : ''}`,
              ].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.warning} />
        </TouchableOpacity>
      )}

      {/* ── Résumé badges notifs + messages ── */}
      {totalBadge > 0 && (
        <View style={ds.badgeRow}>
          {stats.notificationsNonLues > 0 && (
            <TouchableOpacity
              style={[ds.badgeCard, stats.hasUrgent && ds.badgeCardUrgent]}
              onPress={() => history.push('/(app)/notifications')}
            >
              <Ionicons name="notifications" size={16} color={stats.hasUrgent ? COLORS.danger : COLORS.primary} />
              <Text style={[ds.badgeCardText, stats.hasUrgent && { color: COLORS.danger }]}>
                {stats.notificationsNonLues} notif{stats.notificationsNonLues > 1 ? 's' : ''}
              </Text>
            </TouchableOpacity>
          )}
          {stats.messagesNonLus > 0 && (
            <TouchableOpacity style={ds.badgeCard} onPress={() => history.push('/(app)/messages')}>
              <Ionicons name="chatbubbles" size={16} color={COLORS.primary} />
              <Text style={ds.badgeCardText}>
                {stats.messagesNonLus} message{stats.messagesNonLus > 1 ? 's' : ''}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ── Ventes confirmées à encaisser (caissier + propriétaire) ── */}
      {(isCaissier || isProprietaire) && stats.nb_ventes_confirmees > 0 && (
        <TouchableOpacity style={ds.commandeCard} onPress={() => history.push('/(app)/ventes' as any)}>
          <View style={[ds.kpiIcon, { backgroundColor: '#eff6ff' }]}>
            <Ionicons name="cash-outline" size={22} color={COLORS.info} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={ds.commandeTitle}>
              {stats.nb_ventes_confirmees} vente{stats.nb_ventes_confirmees > 1 ? 's' : ''} à encaisser
            </Text>
            <Text style={ds.commandeSub}>Toucher pour encaisser</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.gray} />
        </TouchableOpacity>
      )}

      {/* ── Ventes à valider (vendeur + propriétaire) ── */}
      {(isVendeur || isProprietaire) && (
        <TouchableOpacity style={ds.commandeCard} onPress={() => history.push('/(app)/ventes' as any)}>
          <View style={[ds.kpiIcon, { backgroundColor: COLORS.primaryLight }]}>
            <Ionicons name="clipboard-outline" size={22} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={ds.commandeTitle}>
              {isVendeur ? 'Mes ventes en cours' : 'Commandes en attente'}
            </Text>
            <Text style={ds.commandeSub}>
              {isVendeur ? 'Brouillons à valider' : 'Ventes à valider ou encaisser'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.gray} />
        </TouchableOpacity>
      )}

      {/* ── Accès rapides ── */}
      <View style={ds.sectionHeader}>
        <Text style={ds.sectionTitle}>Accès rapides</Text>
      </View>
      <View style={ds.shortcutGrid}>
        {(accesRapides.length > 0
          ? accesRapides.map(m => ({
              key: String(m.id), label: m.name,
              icon: getMenuIcon(m.name), onPress: () => navigateTo(m.path),
            }))
          : shortcutsFallback.map(s => ({
              ...s, onPress: () => history.push(s.path as any),
            }))
        ).map(item => (
          <TouchableOpacity key={item.key} style={ds.shortcut} onPress={item.onPress} activeOpacity={0.7}>
            <View style={ds.shortcutIcon}>
              <Ionicons name={item.icon as any} size={26} color={COLORS.primary} />
            </View>
            <Text style={ds.shortcutLabel} numberOfLines={2}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Tous les modules (menus backend) ── */}
      {menusValides.length > 0 && (
        <>
          <Text style={[ds.sectionTitle, { marginHorizontal: 16, marginTop: 20, marginBottom: 10 }]}>
            Tous les modules
          </Text>
          <View style={ds.allMenusList}>
            {menusValides.filter(m => m.path !== '/dashboard').map(menu => (
              <TouchableOpacity key={menu.id} style={ds.allMenuRow}
                onPress={() => navigateTo(menu.path)} activeOpacity={0.7}>
                <View style={ds.allMenuIcon}>
                  <Ionicons name={getMenuIcon(menu.name) as any} size={20} color={COLORS.primary} />
                </View>
                <Text style={ds.allMenuLabel}>{menu.name}</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.grayLight} />
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Text style={ds.pollingHint}>Mise à jour automatique toutes les 30s</Text>
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const ds = StyleSheet.create({
  container:       { flex: 1, backgroundColor: COLORS.background },
  centered:        { flex: 1, justifyContent: 'center', alignItems: 'center' },

  topBar:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 20, backgroundColor: '#fff' },
  greeting:        { fontSize: 13, color: COLORS.gray },
  userName:        { fontSize: 20, fontWeight: 'bold', color: COLORS.secondary, marginTop: 2 },
  topActions:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn:         { position: 'relative', padding: 6 },
  badge:           { position: 'absolute', top: 0, right: 0, borderRadius: 9, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: '#fff' },
  badgeText:       { fontSize: 10, color: '#fff', fontWeight: 'bold' },

  roleBanner:      { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primaryLight, marginHorizontal: 16, marginBottom: 4, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, gap: 8, borderWidth: 1, borderColor: '#c8f0e0' },
  roleBannerText:  { fontSize: 12, color: COLORS.primary, fontWeight: '500', flex: 1 },

  urgentBanner:    { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.danger, marginHorizontal: 16, marginTop: 8, borderRadius: 12, padding: 14, gap: 10 },
  urgentIcon:      { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  urgentTitle:     { fontSize: 14, fontWeight: '700', color: '#fff' },
  urgentSub:       { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },

  kpiGrid:         { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, paddingTop: 12, gap: 8 },
  kpiCard:         { backgroundColor: '#fff', borderRadius: 12, padding: 14, width: '47.5%', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  kpiIcon:         { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  kpiValue:        { fontSize: 17, fontWeight: 'bold', color: COLORS.secondary },
  kpiLabel:        { fontSize: 11, color: COLORS.gray, marginTop: 3 },

  alertBanner:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fef9e7', borderRadius: 12, marginHorizontal: 16, marginTop: 12, padding: 14, gap: 10, borderWidth: 1, borderColor: '#f9ca5a' },
  alertTitle:      { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  alertSub:        { fontSize: 12, color: COLORS.warning, marginTop: 2 },

  badgeRow:        { flexDirection: 'row', paddingHorizontal: 16, marginTop: 10, gap: 8, flexWrap: 'wrap' },
  badgeCard:       { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primaryLight, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#c8f0e0' },
  badgeCardUrgent: { backgroundColor: '#fde8e8', borderColor: '#f5a0a0' },
  badgeCardText:   { fontSize: 12, color: COLORS.secondary, fontWeight: '500' },

  commandeCard:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, marginHorizontal: 16, marginTop: 8, padding: 14, gap: 12, elevation: 1 },
  commandeTitle:   { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  commandeSub:     { fontSize: 12, color: COLORS.gray, marginTop: 2 },

  sectionHeader:   { marginHorizontal: 16, marginTop: 20, marginBottom: 10 },
  sectionTitle:    { fontSize: 16, fontWeight: '700', color: COLORS.secondary },

  shortcutGrid:    { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, gap: 10 },
  shortcut:        { backgroundColor: '#fff', borderRadius: 12, padding: 16, width: '30%', alignItems: 'center', elevation: 1 },
  shortcutIcon:    { width: 50, height: 50, borderRadius: 14, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  shortcutLabel:   { fontSize: 12, color: COLORS.secondary, textAlign: 'center', fontWeight: '500', lineHeight: 16 },

  allMenusList:    { backgroundColor: '#fff', borderRadius: 12, marginHorizontal: 16, overflow: 'hidden', elevation: 1 },
  allMenuRow:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  allMenuIcon:     { width: 36, height: 36, borderRadius: 8, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  allMenuLabel:    { flex: 1, fontSize: 15, color: COLORS.secondary },
  pollingHint:     { textAlign: 'center', fontSize: 10, color: COLORS.grayLight, marginTop: 16 },
});