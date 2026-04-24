// app/(app)/notifications/index.tsx — Pharmy-C v4.2
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, AppState,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons }   from '@expo/vector-icons';
import { notificationService } from '../../../src/services/notificationService';
import { formatDateTime }       from '../../../src/utils/formatters';
import { EmptyState }           from '../../../src/components/shared/EmptyState';
import { COLORS }               from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

const POLL_MS = 30_000;

function getStyle(type: string): { icon: string; color: string; bg: string; label: string } {
  const m: Record<string, any> = {
    rupture_stock:          { icon: 'close-circle',         color: COLORS.danger,  bg: '#fde8e8', label: 'Rupture'           },
    stock_faible:           { icon: 'warning',              color: COLORS.warning, bg: '#fef3e2', label: 'Stock faible'      },
    expiration_proche:      { icon: 'time',                 color: COLORS.warning, bg: '#fef3e2', label: 'Expiration proche' },
    produit_expire:         { icon: 'alert-circle',         color: COLORS.danger,  bg: '#fde8e8', label: 'Expiré'           },
    vente_a_valider:        { icon: 'cart',                 color: COLORS.info,    bg: '#e3f3ff', label: 'À valider'        },
    vente_confirmee:        { icon: 'checkmark-circle',     color: COLORS.primary, bg: '#e8f8f5', label: 'Confirmée'        },
    vente_payee:            { icon: 'cash',                 color: COLORS.primary, bg: '#e8f8f5', label: 'Payée'            },
    vente_annulee:          { icon: 'close-circle-outline', color: COLORS.danger,  bg: '#fde8e8', label: 'Annulée'          },
    ordonnance_a_dispenser: { icon: 'medkit',               color: '#9b59b6',      bg: '#f4ecf7', label: 'Ordonnance'       },
    ordonnance_expiree:     { icon: 'alert',                color: COLORS.danger,  bg: '#fde8e8', label: 'Ord. expirée'     },
    bon_commande_recu:      { icon: 'cube',                 color: COLORS.info,    bg: '#e3f3ff', label: 'Livraison'        },
    message:                { icon: 'chatbubble',           color: COLORS.primary, bg: '#e8f8f5', label: 'Message'          },
    systeme:                { icon: 'settings',             color: COLORS.gray,    bg: '#f5f5f5', label: 'Système'          },
  };
  return m[type] ?? { icon: 'notifications', color: COLORS.primary, bg: COLORS.primaryLight, label: type ?? '—' };
}

const FILTRES = [
  { key: 'tous',       label: 'Toutes'      },
  { key: 'stock',      label: 'Stock'       },
  { key: 'vente',      label: 'Ventes'      },
  { key: 'ordonnance', label: 'Ordonnances' },
  { key: 'autre',      label: 'Autres'      },
];

function matchFiltre(type: string, filtre: string): boolean {
  if (filtre === 'tous')       return true;
  if (filtre === 'stock')      return ['rupture_stock','stock_faible','expiration_proche','produit_expire'].includes(type);
  if (filtre === 'vente')      return type.startsWith('vente');
  if (filtre === 'ordonnance') return type.startsWith('ordonnance');
  if (filtre === 'autre')      return ['message','systeme','bon_commande_recu'].includes(type);
  return true;
}

export default function NotificationsScreen() {
  const router = useRouter();

  const history = useNavigationHistory();
  const [toutes,     setToutes]     = useState<any[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [onglet,     setOnglet]     = useState<'non_lues'|'toutes'>('non_lues');
  const [filtre,     setFiltre]     = useState('tous');

  const appState = useRef(AppState.currentState);
  const pollRef  = useRef<any>(null);

  const load = useCallback(async (bg = false) => {
    try {
      const res  = await notificationService.getNotifications({ limit: 200 });
      const data = (res as any)?.data ?? res;
      setToutes(Array.isArray(data) ? data : []);
    } catch { /* silencieux */ }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    pollRef.current = setInterval(() => {
      if (appState.current === 'active') load(true);
    }, POLL_MS);
    const sub = AppState.addEventListener('change', s => {
      appState.current = s;
      if (s === 'active') load(true);
    });
    return () => { clearInterval(pollRef.current); sub.remove(); };
  }, [load]);

  const marquerLue = useCallback(async (id: number) => {
    try {
      await notificationService.markAsRead(id);
      setToutes(prev => prev.map(n => n.id === id ? { ...n, lu: true } : n));
    } catch {}
  }, []);

  const toutMarquerLu = useCallback(async () => {
    try {
      if ((notificationService as any).markAllAsRead) {
        await (notificationService as any).markAllAsRead();
      } else {
        await Promise.allSettled(toutes.filter(n => !n.lu).map(n => notificationService.markAsRead(n.id)));
      }
      setToutes(prev => prev.map(n => ({ ...n, lu: true })));
    } catch {}
  }, [toutes]);

  const naviguerVers = useCallback((notif: any) => {
    if (!notif.lu) marquerLue(notif.id);
    if (notif.id_vente)      { history.push(`/(app)/ventes/${notif.id_vente}` as any); return; }
    if (notif.id_produit)    { history.push(`/(app)/produits/${notif.id_produit}` as any); return; }
    if (notif.id_ordonnance) { history.push(`/(app)/ordonnances/${notif.id_ordonnance}` as any); return; }
    const t = notif.type_notif ?? '';
    if (t.startsWith('vente'))        history.push('/(app)/ventes' as any);
    else if (t.includes('stock'))     history.push('/(app)/produits' as any);
    else if (t.includes('ordonnance'))history.push('/(app)/ordonnances' as any);
    else if (t === 'message')         history.push('/(app)/messages' as any);
    else if (t.includes('commande'))  history.push('/(app)/bons-commande' as any);
  }, [marquerLue, history]);

  const nonLues   = toutes.filter(n => !n.lu);
  const nbNonLues = nonLues.length;
  const source    = onglet === 'non_lues' ? nonLues : toutes;
  const affichees = source.filter(n => matchFiltre(n.type_notif ?? '', filtre));

  if (loading) return (
    <View style={ns.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  return (
    <View style={ns.container}>

      {/* ── Header ── */}
      <View style={ns.header}>
        <View>
          <Text style={ns.title}>Notifications</Text>
          <Text style={ns.subtitle}>
            {nbNonLues > 0
              ? `${nbNonLues} non lue${nbNonLues > 1 ? 's' : ''} · actualisation 30s`
              : 'Tout est lu ✓ · actualisation 30s'}
          </Text>
        </View>
        <View style={ns.headerActions}>
          {nbNonLues > 0 && (
            <TouchableOpacity style={ns.readAllBtn} onPress={toutMarquerLu}>
              <Ionicons name="checkmark-done" size={18} color={COLORS.primary} />
              <Text style={ns.readAllText}>Tout lire</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={ns.msgBtn} onPress={() => router.push('/(app)/messages' as any)}>
            <Ionicons name="chatbubbles-outline" size={22} color={COLORS.secondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Onglets Non lues / Toutes ── */}
      <View style={ns.onglets}>
        {(['non_lues', 'toutes'] as const).map(tab => (
          <TouchableOpacity key={tab}
            style={[ns.onglet, onglet === tab && ns.ongletActive]}
            onPress={() => setOnglet(tab)}>
            <Text style={[ns.ongletText, onglet === tab && ns.ongletTextActive]}>
              {tab === 'non_lues' ? 'Non lues' : `Toutes (${toutes.length})`}
            </Text>
            {tab === 'non_lues' && nbNonLues > 0 && (
              <View style={ns.ongletBadge}>
                <Text style={ns.ongletBadgeText}>{nbNonLues > 9 ? '9+' : nbNonLues}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Filtres catégorie ── */}
      <FlatList
        horizontal data={FILTRES} keyExtractor={f => f.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[ns.chip, filtre === item.key && ns.chipActive]}
            onPress={() => setFiltre(item.key)}>
            <Text style={[ns.chipText, filtre === item.key && ns.chipTextActive]}>{item.label}</Text>
          </TouchableOpacity>
        )}
      />

      {/* ── Bannière Messages ── */}
      <TouchableOpacity style={ns.msgBanner} onPress={() => router.push('/(app)/messages' as any)}>
        <View style={ns.msgBannerIcon}>
          <Ionicons name="chatbubbles" size={20} color={COLORS.primary} />
        </View>
        <View style={ns.msgBannerText}>
          <Text style={ns.msgBannerTitle}>Messages & Discussions</Text>
          <Text style={ns.msgBannerSub}>Chat avec vos employés et fournisseurs</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={COLORS.gray} />
      </TouchableOpacity>

      {/* ── Liste ── */}
      <FlatList
        data={affichees}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="notifications-off-outline"
            title={onglet === 'non_lues' ? 'Tout est lu ✓' : 'Aucune notification'}
            subtitle={onglet === 'non_lues'
              ? 'Basculez sur "Toutes" pour voir l\'historique'
              : 'Aucune notification pour le moment'
            }
          />
        }
        renderItem={({ item }) => {
          const { icon, color, bg, label } = getStyle(item.type_notif ?? '');
          const titre    = item.titre ?? (item.type_notif ?? '').replace(/_/g, ' ');
          const message  = item.message ?? '';
          const priorite = item.priorite ?? 1;
          const isUrgent = priorite >= 3;
          const hasLink  = !!(item.id_vente || item.id_produit || item.id_ordonnance);

          return (
            <TouchableOpacity
              style={[
                ns.card,
                !item.lu && ns.cardUnread,
                isUrgent && !item.lu && ns.cardUrgent,
                item.lu  && ns.cardLue,
              ]}
              onPress={() => naviguerVers(item)}
              activeOpacity={0.75}>
              <View style={[ns.iconBox, { backgroundColor: bg, opacity: item.lu ? 0.65 : 1 }]}>
                <Ionicons name={icon as any} size={22} color={color} />
                {isUrgent && !item.lu && <View style={ns.urgentDot} />}
              </View>
              <View style={ns.cardContent}>
                <View style={ns.cardTop}>
                  <Text style={[ns.cardTitre, !item.lu && ns.cardTitreBold, item.lu && ns.cardTitreLue]}
                    numberOfLines={1}>{titre}</Text>
                  <Text style={ns.cardDate}>{formatDateTime(item.date_notif)}</Text>
                </View>
                <Text style={[ns.cardMsg, item.lu && { color: COLORS.grayLight }]} numberOfLines={2}>
                  {message}
                </Text>
                <View style={ns.cardBottom}>
                  <View style={[ns.tag, { backgroundColor: bg, opacity: item.lu ? 0.7 : 1 }]}>
                    <Text style={[ns.tagText, { color }]}>{label}</Text>
                  </View>
                  {isUrgent && !item.lu && (
                    <View style={[ns.tag, { backgroundColor: '#fde8e8' }]}>
                      <Text style={[ns.tagText, { color: COLORS.danger }]}>🚨 Urgent</Text>
                    </View>
                  )}
                  {priorite === 2 && !isUrgent && !item.lu && (
                    <View style={[ns.tag, { backgroundColor: '#fef3e2' }]}>
                      <Text style={[ns.tagText, { color: COLORS.warning }]}>⚠️ Important</Text>
                    </View>
                  )}
                  {item.lu && onglet === 'toutes' && (
                    <View style={[ns.tag, { backgroundColor: '#f1f5f9' }]}>
                      <Text style={[ns.tagText, { color: '#94a3b8' }]}>✓ Lu</Text>
                    </View>
                  )}
                  {hasLink && !item.lu && <Text style={ns.voirLien}>Voir →</Text>}
                </View>
              </View>
              {!item.lu && <View style={[ns.unreadDot, isUrgent && { backgroundColor: COLORS.danger }]} />}
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const ns = StyleSheet.create({
  container:       { flex: 1, backgroundColor: COLORS.background },
  centered:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:           { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  subtitle:        { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  headerActions:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  readAllBtn:      { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: COLORS.primaryLight, borderRadius: 10 },
  readAllText:     { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  msgBtn:          { padding: 6 },
  onglets:         { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  onglet:          { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 13, gap: 6 },
  ongletActive:    { borderBottomWidth: 2.5, borderBottomColor: COLORS.primary },
  ongletText:      { fontSize: 14, color: COLORS.gray, fontWeight: '500' },
  ongletTextActive:{ color: COLORS.primary, fontWeight: '700' },
  ongletBadge:     { backgroundColor: COLORS.danger, borderRadius: 10, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  ongletBadgeText: { fontSize: 10, color: '#fff', fontWeight: 'bold' },
  chip:            { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipActive:      { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText:        { fontSize: 12, color: COLORS.gray },
  chipTextActive:  { color: '#fff', fontWeight: '600' },
  msgBanner:       { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primaryLight, marginHorizontal: 16, marginBottom: 8, borderRadius: 12, padding: 12, gap: 10, borderWidth: 1, borderColor: '#c8f0e0' },
  msgBannerIcon:   { width: 38, height: 38, borderRadius: 10, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  msgBannerText:   { flex: 1 },
  msgBannerTitle:  { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  msgBannerSub:    { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  card:            { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6, borderRadius: 12, padding: 12, elevation: 1, gap: 12, marginTop: 2 },
  cardUnread:      { borderLeftWidth: 3, borderLeftColor: COLORS.primary },
  cardUrgent:      { borderLeftWidth: 3, borderLeftColor: COLORS.danger },
  cardLue:         { opacity: 0.78 },
  iconBox:         { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', position: 'relative', flexShrink: 0 },
  urgentDot:       { position: 'absolute', top: 0, right: 0, width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.danger, borderWidth: 2, borderColor: '#fff' },
  cardContent:     { flex: 1 },
  cardTop:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 3 },
  cardTitre:       { fontSize: 14, color: COLORS.secondary, flex: 1, marginRight: 6, textTransform: 'capitalize' },
  cardTitreBold:   { fontWeight: '700' },
  cardTitreLue:    { color: COLORS.gray, fontWeight: '400' },
  cardDate:        { fontSize: 10, color: COLORS.gray, flexShrink: 0 },
  cardMsg:         { fontSize: 13, color: COLORS.gray, lineHeight: 18, marginBottom: 6 },
  cardBottom:      { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  tag:             { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  tagText:         { fontSize: 10, fontWeight: '600' },
  voirLien:        { fontSize: 11, color: COLORS.primary, fontWeight: '600', marginLeft: 4 },
  unreadDot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginTop: 4, flexShrink: 0 },
});