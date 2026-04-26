
// app/(app)/rapports/mouvements.tsx — Pharmy-C v4.3
// ============================================================
// CORRECTION :
//   FIX #1 : res.data sans défense → crash si Axios retourne
//            le tableau directement
//            → remplacé par (res as any)?.data ?? res
// ============================================================

import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { useRouter }      from 'expo-router';
import { Ionicons }       from '@expo/vector-icons';
import { rapportService } from '../../../src/services/rapportService';
import { formatDate }     from '../../../src/utils/formatters';
import { COLORS }         from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function RapportMouvementsScreen() {
  const router    = useRouter();
  const history   = useNavigationHistory();
  const today     = new Date();
  const firstDay  = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];

  const [dateDebut] = useState(firstDay);
  const [dateFin]   = useState(today.toISOString().split('T')[0]);
  const [tab,       setTab]     = useState<'entrees' | 'sorties'>('entrees');
  const [data,      setData]    = useState<any>(null);
  const [loading,   setLoading] = useState(true);

  useEffect(() => {
    rapportService.getMouvementsStock({ date_debut: dateDebut, date_fin: dateFin })
      // FIX #1 : défense sur .data
      .then(res  => setData((res as any)?.data ?? res))
      .catch(()  => Alert.alert('Erreur', 'Impossible de charger les mouvements'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <View style={rmv.centered}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );

  const items: any[] = tab === 'entrees'
    ? (data?.entrees ?? [])
    : (data?.sorties ?? []);

  return (
    <View style={rmv.container}>

      {/* ── Header ── */}
      <View style={rmv.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={rmv.title}>Mouvements de stock</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* ── Bilan ── */}
      <View style={rmv.bilanRow}>
        <View style={[rmv.bilanCard, { borderLeftColor: COLORS.primary }]}>
          <Text style={rmv.bilanLabel}>Entrées</Text>
          <Text style={[rmv.bilanVal, { color: COLORS.primary }]}>
            {`+${data?.total_entrees_boites ?? 0}`}
          </Text>
          <Text style={rmv.bilanUnit}>boîtes</Text>
        </View>
        <View style={[rmv.bilanCard, { borderLeftColor: COLORS.warning }]}>
          <Text style={rmv.bilanLabel}>Sorties</Text>
          <Text style={[rmv.bilanVal, { color: COLORS.warning }]}>
            {`-${data?.total_sorties_boites ?? 0}`}
          </Text>
          <Text style={rmv.bilanUnit}>boîtes</Text>
        </View>
        <View style={[rmv.bilanCard, {
          borderLeftColor: (data?.bilan_net ?? 0) >= 0 ? COLORS.primary : COLORS.danger,
        }]}>
          <Text style={rmv.bilanLabel}>Bilan net</Text>
          <Text style={[rmv.bilanVal, {
            color: (data?.bilan_net ?? 0) >= 0 ? COLORS.primary : COLORS.danger,
          }]}>
            {`${(data?.bilan_net ?? 0) >= 0 ? '+' : ''}${data?.bilan_net ?? 0}`}
          </Text>
          <Text style={rmv.bilanUnit}>boîtes</Text>
        </View>
      </View>

      {/* ── Onglets ── */}
      <View style={rmv.tabs}>
        {(['entrees', 'sorties'] as const).map(t => (
          <TouchableOpacity
            key={t}
            style={[rmv.tab, tab === t && rmv.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[rmv.tabText, tab === t && rmv.tabTextActive]}>
              {t === 'entrees'
                ? `Entrées (${data?.entrees?.length ?? 0})`
                : `Sorties (${data?.sorties?.length ?? 0})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Liste ── */}
      <FlatList
        data={items}
        keyExtractor={(item: any) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={
          <View style={rmv.emptyState}>
            <Ionicons name="swap-horizontal-outline" size={40} color={COLORS.grayLight} />
            <Text style={rmv.emptyText}>Aucun mouvement sur cette période</Text>
          </View>
        }
        renderItem={({ item }: any) => (
          <View style={rmv.row}>
            <View style={[rmv.iconBox, {
              backgroundColor: tab === 'entrees' ? COLORS.primaryLight : '#fef9e7',
            }]}>
              <Ionicons
                name={tab === 'entrees' ? 'arrow-down-circle' : 'arrow-up-circle'}
                size={20}
                color={tab === 'entrees' ? COLORS.primary : COLORS.warning}
              />
            </View>
            <View style={rmv.info}>
              <Text style={rmv.produit}>{item.produit}</Text>
              <Text style={rmv.detail}>
                {`${tab === 'entrees' ? (item.type ?? '') : (item.motif ?? '')} · ${formatDate(item.date)}`}
              </Text>
              {tab === 'entrees' && !!item.fournisseur && (
                <Text style={rmv.fournisseur}>{item.fournisseur}</Text>
              )}
            </View>
            <Text style={[rmv.qty, {
              color: tab === 'entrees' ? COLORS.primary : COLORS.warning,
            }]}>
              {`${tab === 'entrees' ? '+' : '-'}${item.quantite}`}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const rmv = StyleSheet.create({
  container:    { flex: 1, backgroundColor: COLORS.background },
  centered:     { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:        { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  bilanRow:     { flexDirection: 'row', padding: 12, gap: 8 },
  bilanCard:    { flex: 1, backgroundColor: '#fff', borderRadius: 10, padding: 12, borderLeftWidth: 4, elevation: 1 },
  bilanLabel:   { fontSize: 11, color: COLORS.gray },
  bilanVal:     { fontSize: 20, fontWeight: 'bold', marginTop: 2 },
  bilanUnit:    { fontSize: 10, color: COLORS.gray },
  tabs:         { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  tab:          { flex: 1, paddingVertical: 13, alignItems: 'center' },
  tabActive:    { borderBottomWidth: 2, borderBottomColor: COLORS.primary },
  tabText:      { fontSize: 14, color: COLORS.gray, fontWeight: '500' },
  tabTextActive:{ color: COLORS.primary, fontWeight: '700' },
  row:          { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 5, borderRadius: 8, padding: 11, elevation: 1, marginTop: 4 },
  iconBox:      { width: 38, height: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: 11 },
  info:         { flex: 1 },
  produit:      { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  detail:       { fontSize: 11, color: COLORS.gray, marginTop: 2, textTransform: 'capitalize' },
  fournisseur:  { fontSize: 11, color: COLORS.info, marginTop: 1 },
  qty:          { fontSize: 16, fontWeight: 'bold' },
  emptyState:   { padding: 40, alignItems: 'center', gap: 8 },
  emptyText:    { fontSize: 14, color: COLORS.gray },
});
