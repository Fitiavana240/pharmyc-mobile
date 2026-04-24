import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  AppState,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/constants/colors';
import { useAuth } from '@/src/context/AuthContext';
import { useDevise } from '@/src/context/DeviseContext';
import { adminService } from '@/src/services/adminService';
import { messageService } from '@/src/services/messageService';
import { notificationService } from '@/src/services/notificationService';
import { formatDate } from '@/src/utils/formatters';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

const POLL_MS = 30000; // 30 secondes

export default function AdminDashboardScreen() {
  
  const router = useRouter();
  const history = useNavigationHistory();
  const { user } = useAuth();
  const { format } = useDevise();

  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // États pour les badges
  const [nbNotifs, setNbNotifs] = useState(0);
  const [nbMessages, setNbMessages] = useState(0);
  const [hasUrgent, setHasUrgent] = useState(false);

  const appState = useRef(AppState.currentState);
  const pollRef = useRef<any>(null);
  const premiereCharge = useRef(true);

  const loadStats = useCallback(async () => {
    try {
      setError(null);
      const res = await adminService.getDashboard();
      const data = (res as any)?.data ?? res;
      setStats(data);
    } catch (err: any) {
      console.error('Erreur chargement dashboard admin', err);
      // Données mockées pour le développement
      setStats({
        pharmacies: { total: 12, actives: 10 },
        utilisateurs: { total: 45, actifs: 38 },
        abonnements: {
          actifs: 9,
          essai: 2,
          expires: 1,
          suspendus: 0,
          paiements_en_attente: 3,
        },
        revenus: {
          mois_courant: 4500000,
          mois_precedent: 4200000,
          evolution_pct: 7.1,
        },
        fournisseurs: { total: 8 },
        dernieres_actions: [
          { id: 1, action: 'Paiement en attente', pharmacie: 'Pharmacie Centrale', date: new Date().toISOString() },
          { id: 2, action: 'Nouvelle pharmacie', pharmacie: 'Pharmacie du Marché', date: new Date(Date.now() - 86400000).toISOString() },
          { id: 3, action: 'Abonnement expiré', pharmacie: 'Pharmacie de la Gare', date: new Date(Date.now() - 172800000).toISOString() },
        ],
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadBadges = useCallback(async () => {
    try {
      const [notifRes, convRes] = await Promise.allSettled([
        notificationService.getNotifications({ non_lues: true, limit: 50 }),
        messageService.getConversations(),
      ]);

      if (notifRes.status === 'fulfilled') {
        const raw = notifRes.value as any;
        const liste = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
        const count = liste.length;
        const urgent = liste.some((n: any) => (n.priorite ?? 1) >= 3 || n.type_notif === 'rupture_stock');
        setNbNotifs(count);
        setHasUrgent(urgent);
      }

      if (convRes.status === 'fulfilled') {
        const raw = convRes.value as any;
        const data = raw?.data ?? raw;
        const total = Array.isArray(data) ? data.reduce((s: number, c: any) => s + (c.non_lus ?? 0), 0) : 0;
        setNbMessages(total);
      }
    } catch (error) {
      // Silencieux
    }
  }, []);

  const loadAll = useCallback(async (silencieux = false) => {
    await Promise.all([loadStats(), loadBadges()]);
    premiereCharge.current = false;
  }, [loadStats, loadBadges]);

  useEffect(() => {
    loadAll(true);
  }, []);

  // Polling
  useEffect(() => {
    pollRef.current = setInterval(() => {
      if (appState.current === 'active') loadAll(false);
    }, POLL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      appState.current = state;
      if (state === 'active') loadAll(false);
    });
    return () => {
      clearInterval(pollRef.current);
      sub.remove();
    };
  }, [loadAll]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAll(true);
  };

  if (loading && !stats) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ marginTop: 10, color: COLORS.gray }}>Chargement...</Text>
      </View>
    );
  }

  if (error && !stats) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color={COLORS.danger} />
        <Text style={[styles.errorText, { marginTop: 16 }]}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => loadAll()}>
          <Text style={styles.retryBtnText}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const s = stats!;
  const totalBadge = nbNotifs + nbMessages;

  const modules = [
    { label: 'Pharmacies', icon: 'business-outline', path: '/(app)/admin/pharmacies', color: COLORS.primary, count: s.pharmacies?.total },
    { label: 'Employés', icon: 'people-outline', path: '/(app)/admin/employes', color: '#3498db', count: s.utilisateurs?.total },
    { label: 'Fournisseurs', icon: 'cube-outline', path: '/(app)/admin/fournisseurs', color: '#9b59b6', count: s.fournisseurs?.total },
    { label: 'Alertes', icon: 'warning-outline', path: '/(app)/admin/alertes', color: COLORS.warning, badge: s.abonnements?.paiements_en_attente || 0 },
    { label: 'Historique', icon: 'time-outline', path: '/(app)/admin/historique', color: '#7f8c8d' },
  ];

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
    >
      {/* En-tête avec badges notifs/messages (style dashboard) */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.greeting}>Bonjour, {user?.nom || 'Admin'}</Text>
          <Text style={styles.subGreeting}>Tableau de bord administrateur</Text>
        </View>
        <View style={styles.topActions}>
          {/* Messages */}
          <TouchableOpacity style={styles.iconBtn} onPress={() => history.push('/(app)/messages')}>
            <Ionicons name="chatbubbles-outline" size={24} color={COLORS.secondary} />
            {nbMessages > 0 && (
              <View style={[styles.badge, { backgroundColor: COLORS.primary }]}>
                <Text style={styles.badgeText}>{nbMessages > 9 ? '9+' : nbMessages}</Text>
              </View>
            )}
          </TouchableOpacity>
          {/* Notifications */}
          <TouchableOpacity style={styles.iconBtn} onPress={() => history.push('/(app)/notifications')}>
            <Ionicons
              name={nbNotifs > 0 ? 'notifications' : 'notifications-outline'}
              size={24}
              color={hasUrgent ? COLORS.danger : COLORS.secondary}
            />
            {nbNotifs > 0 && (
              <View style={[styles.badge, { backgroundColor: hasUrgent ? COLORS.danger : COLORS.primary }]}>
                <Text style={styles.badgeText}>{nbNotifs > 9 ? '9+' : nbNotifs}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Résumé des badges (optionnel, comme dans dashboard) */}
      {totalBadge > 0 && (
        <View style={styles.badgeRow}>
          {nbNotifs > 0 && (
            <TouchableOpacity
              style={[styles.badgeCard, hasUrgent && styles.badgeCardUrgent]}
              onPress={() => history.push('/(app)/notifications')}
            >
              <Ionicons name="notifications" size={16} color={hasUrgent ? COLORS.danger : COLORS.primary} />
              <Text style={[styles.badgeCardText, hasUrgent && { color: COLORS.danger }]}>
                {nbNotifs} notif{nbNotifs > 1 ? 's' : ''}
              </Text>
            </TouchableOpacity>
          )}
          {nbMessages > 0 && (
            <TouchableOpacity style={styles.badgeCard} onPress={() => history.push('/(app)/messages')}>
              <Ionicons name="chatbubbles" size={16} color={COLORS.primary} />
              <Text style={styles.badgeCardText}>
                {nbMessages} message{nbMessages > 1 ? 's' : ''}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* KPIs */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Ionicons name="business-outline" size={24} color={COLORS.primary} />
          <Text style={styles.kpiValue}>{s.pharmacies.total}</Text>
          <Text style={styles.kpiLabel}>Pharmacies</Text>
          <Text style={styles.kpiSub}>{s.pharmacies.actives} actives</Text>
        </View>
        <View style={styles.kpiCard}>
          <Ionicons name="people-outline" size={24} color="#3498db" />
          <Text style={styles.kpiValue}>{s.utilisateurs.total}</Text>
          <Text style={styles.kpiLabel}>Utilisateurs</Text>
          <Text style={styles.kpiSub}>{s.utilisateurs.actifs} actifs</Text>
        </View>
        <View style={styles.kpiCard}>
          <Ionicons name="card-outline" size={24} color="#9b59b6" />
          <Text style={styles.kpiValue}>{s.abonnements.actifs}</Text>
          <Text style={styles.kpiLabel}>Abonnements actifs</Text>
          <Text style={styles.kpiSub}>{s.abonnements.essai} en essai</Text>
        </View>
        <View style={styles.kpiCard}>
          <Ionicons name="cash-outline" size={24} color="#e67e22" />
          <Text style={styles.kpiValue}>{format(s.revenus.mois_courant)}</Text>
          <Text style={styles.kpiLabel}>CA Abonnements</Text>
          <View style={styles.evolutionRow}>
            <Ionicons
              name={s.revenus.evolution_pct >= 0 ? 'trending-up' : 'trending-down'}
              size={14}
              color={s.revenus.evolution_pct >= 0 ? COLORS.success : COLORS.danger}
            />
            <Text style={[styles.kpiSub, { color: s.revenus.evolution_pct >= 0 ? COLORS.success : COLORS.danger }]}>
              {Math.abs(s.revenus.evolution_pct)}%
            </Text>
          </View>
        </View>
      </View>

      {/* Alerte paiements en attente (bannière urgente) */}
      {s.abonnements.paiements_en_attente > 0 && (
        <TouchableOpacity style={styles.urgentBanner} onPress={() => history.push('/(app)/admin/alertes')}>
          <View style={styles.urgentIcon}>
            <Ionicons name="alert-circle" size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.urgentTitle}>Paiements en attente</Text>
            <Text style={styles.urgentSub}>
              {s.abonnements.paiements_en_attente} paiement(s) à valider
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#fff" />
        </TouchableOpacity>
      )}

      {/* Modules */}
      <Text style={styles.sectionTitle}>Modules</Text>
      <View style={styles.modulesGrid}>
        {modules.map((mod) => (
          <TouchableOpacity
            key={mod.path}
            style={styles.moduleCard}
            onPress={() => history.push(mod.path as any)}
          >
            <View style={[styles.moduleIcon, { backgroundColor: mod.color + '20' }]}>
              <Ionicons name={mod.icon as any} size={26} color={mod.color} />
            </View>
            <Text style={styles.moduleLabel}>{mod.label}</Text>
            {mod.count !== undefined && (
              <Text style={styles.moduleCount}>{mod.count}</Text>
            )}
            {mod.badge !== undefined && mod.badge > 0 && (
              <View style={styles.moduleBadge}>
                <Text style={styles.moduleBadgeText}>{mod.badge}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* Dernières actions */}
      {s.dernieres_actions && s.dernieres_actions.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Dernières activités</Text>
            <TouchableOpacity onPress={() => history.push('/(app)/admin/historique')}>
              <Text style={styles.seeAll}>Voir tout</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.activitiesCard}>
            {s.dernieres_actions.map((action: any) => (
              <View key={action.id} style={styles.activityRow}>
                <View style={styles.activityIcon}>
                  <Ionicons name="ellipse" size={10} color={COLORS.primary} />
                </View>
                <View style={styles.activityContent}>
                  <Text style={styles.activityAction}>{action.action}</Text>
                  <Text style={styles.activityPharmacy}>{action.pharmacie}</Text>
                  <Text style={styles.activityDate}>{formatDate(action.date)}</Text>
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: COLORS.danger,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 55,
    paddingBottom: 20,
    backgroundColor: '#fff',
  },
  greeting: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.secondary,
  },
  subGreeting: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 2,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    position: 'relative',
    padding: 6,
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  badgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: 'bold',
  },
  badgeRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 10,
    gap: 8,
    flexWrap: 'wrap',
  },
  badgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#c8f0e0',
  },
  badgeCardUrgent: {
    backgroundColor: '#fde8e8',
    borderColor: '#f5a0a0',
  },
  badgeCardText: {
    fontSize: 12,
    color: COLORS.secondary,
    fontWeight: '500',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    paddingTop: 12,
    gap: 8,
  },
  kpiCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    width: '47%',
    alignItems: 'flex-start',
    marginBottom: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.secondary,
    marginTop: 8,
  },
  kpiLabel: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 11,
    color: COLORS.gray,
    marginTop: 2,
  },
  evolutionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  urgentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warning,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  urgentIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  urgentTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  urgentSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.secondary,
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 12,
  },
  seeAll: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 10,
  },
  moduleCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    width: '30%',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    position: 'relative',
  },
  moduleIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  moduleLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.secondary,
    textAlign: 'center',
  },
  moduleCount: {
    fontSize: 11,
    color: COLORS.gray,
    marginTop: 2,
  },
  moduleBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.danger,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  moduleBadgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: 'bold',
  },
  activitiesCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 14,
    paddingVertical: 8,
    marginBottom: 30,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
  },
  activityIcon: {
    marginTop: 6,
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityAction: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.secondary,
  },
  activityPharmacy: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 2,
  },
  activityDate: {
    fontSize: 11,
    color: COLORS.grayLight,
    marginTop: 4,
  },
});