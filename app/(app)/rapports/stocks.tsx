
// app/(app)/rapports/stocks.tsx — Pharmy-C v4.2 — useDevise
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { rapportService } from '../../../src/services/rapportService';
import { COLORS }          from '../../../src/constants/colors';
import { useDevise }       from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';

export default function RapportStockScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { format } = useDevise();
  const [data,    setData]    = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab,     setTab]     = useState<'faible'|'expiration'|'categories'>('faible');

  useEffect(() => {
    rapportService.getStockValorise()
      .then(res  => setData((res as any)?.data ?? res))
      .catch(()  => Alert.alert('Erreur', 'Impossible de charger le stock'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <View style={rst.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;

  return (
    <ScrollView style={rst.container}>
      <View style={rst.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={rst.title}>Stock valorisé</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={rst.valorCard}>
        <Text style={rst.valorLabel}>Valeur totale du stock</Text>
        <Text style={rst.valorVal}>{format(data?.valeur_totale_stock ?? 0)}</Text>
        <Text style={rst.valorSub}>{`${data?.nb_produits_total ?? 0} produits en catalogue`}</Text>
      </View>

      <View style={rst.alertsRow}>
        {[
          { icon: 'alert-circle', label: 'Stock faible',     count: data?.nb_stock_faible      ?? 0, color: COLORS.warning },
          { icon: 'time',         label: 'Expiration proche', count: data?.nb_expirations_proches ?? 0, color: COLORS.warning },
          { icon: 'close-circle', label: 'Rupture',           count: data?.nb_produits_epuises  ?? 0, color: COLORS.danger  },
        ].map(a => (
          <View key={a.label} style={rst.alertCard}>
            <Ionicons name={a.icon as any} size={22} color={a.count > 0 ? a.color : COLORS.gray} />
            <Text style={[rst.alertCount, { color: a.count > 0 ? a.color : COLORS.gray }]}>{a.count}</Text>
            <Text style={rst.alertLabel}>{a.label}</Text>
          </View>
        ))}
      </View>

      <View style={rst.tabs}>
        {(['faible', 'expiration', 'categories'] as const).map(t => (
          <TouchableOpacity key={t} style={[rst.tab, tab === t && rst.tabActive]} onPress={() => setTab(t)}>
            <Text style={[rst.tabText, tab === t && rst.tabTextActive]}>
              {t === 'faible' ? 'Stock faible' : t === 'expiration' ? 'Expirations' : 'Catégories'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'faible' && (data?.stock_faible ?? []).map((p: any) => (
        <View key={p.id} style={rst.itemRow}>
          <View style={[rst.dot, { backgroundColor: p.stock === 0 ? COLORS.danger : COLORS.warning }]} />
          <Text style={rst.itemNom} numberOfLines={1}>{p.nom}</Text>
          <Text style={[rst.itemVal, { color: p.stock === 0 ? COLORS.danger : COLORS.warning }]}>
            {`${p.stock} / ${p.seuil} pcs`}
          </Text>
        </View>
      ))}

      {tab === 'expiration' && (data?.expirations_proches ?? []).map((p: any) => (
        <View key={p.id} style={rst.itemRow}>
          <View style={[rst.dot, { backgroundColor: p.jours_restants <= 7 ? COLORS.danger : COLORS.warning }]} />
          <Text style={rst.itemNom} numberOfLines={1}>{p.nom}</Text>
          <Text style={[rst.itemVal, { color: p.jours_restants <= 7 ? COLORS.danger : COLORS.warning }]}>
            {`J-${p.jours_restants}`}
          </Text>
        </View>
      ))}

      {tab === 'categories' && (data?.par_categorie ?? []).map((c: any) => (
        <View key={c.categorie} style={rst.catRow}>
          <Text style={rst.catNom}>{c.categorie}</Text>
          <Text style={rst.catSub}>{`${c.nb_produits} produits`}</Text>
          <Text style={rst.catVal}>{format(c.valeur)}</Text>
        </View>
      ))}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const rst = StyleSheet.create({
  container:  { flex: 1, backgroundColor: COLORS.background },
  centered:   { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:      { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  valorCard:  { backgroundColor: COLORS.primary, margin: 16, borderRadius: 14, padding: 20, alignItems: 'center' },
  valorLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginBottom: 4 },
  valorVal:   { fontSize: 30, fontWeight: 'bold', color: '#fff' },
  valorSub:   { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  alertsRow:  { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#fff', marginHorizontal: 16, borderRadius: 12, padding: 16, elevation: 1 },
  alertCard:  { alignItems: 'center' },
  alertCount: { fontSize: 22, fontWeight: 'bold', marginTop: 4 },
  alertLabel: { fontSize: 11, color: COLORS.gray, textAlign: 'center', marginTop: 2 },
  tabs:       { flexDirection: 'row', backgroundColor: '#fff', marginTop: 12 },
  tab:        { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive:  { borderBottomWidth: 2, borderBottomColor: COLORS.primary },
  tabText:    { fontSize: 13, color: COLORS.gray },
  tabTextActive:{ color: COLORS.primary, fontWeight: '700' },
  itemRow:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 4, borderRadius: 8, padding: 12, elevation: 1, marginTop: 2 },
  dot:        { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  itemNom:    { flex: 1, fontSize: 14, color: COLORS.secondary },
  itemVal:    { fontSize: 14, fontWeight: '700' },
  catRow:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 4, borderRadius: 8, padding: 12, elevation: 1, marginTop: 2 },
  catNom:     { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  catSub:     { fontSize: 12, color: COLORS.gray, marginRight: 12 },
  catVal:     { fontSize: 14, fontWeight: '700', color: COLORS.primary },
});
