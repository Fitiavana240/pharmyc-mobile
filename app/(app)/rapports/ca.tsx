// app/(app)/rapports/ca.tsx — Pharmy-C v4.2 — useDevise
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { rapportService } from '../../../src/services/rapportService';
import { COLORS }          from '../../../src/constants/colors';
import { useDevise }       from '../../../src/context/DeviseContext';
import { goBack } from 'expo-router/build/global-state/routing';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function RapportCAScreen() {
  const router = useRouter();
  const history = useNavigationHistory();

  const { format } = useDevise();
  const today      = new Date();
  const firstDay   = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];


  const [dateDebut, setDateDebut] = useState(firstDay);
  const [dateFin,   setDateFin]   = useState(today.toISOString().split('T')[0]);
  const [grouper,   setGrouper]   = useState<'jour'|'semaine'|'mois'>('jour');
  const [data,      setData]      = useState<any>(null);
  const [loading,   setLoading]   = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res  = await rapportService.getCA({ date_debut: dateDebut, date_fin: dateFin, grouper_par: grouper });
      const data = (res as any)?.data ?? res;
      setData(data);
    } catch { Alert.alert('Erreur', 'Impossible de charger le rapport'); }
    finally  { setLoading(false); }
  };

  useEffect(() => { load(); }, [dateDebut, dateFin, grouper]);

  const PERIODES = [
    { label: "Aujourd'hui", debut: today.toISOString().split('T')[0],                                       fin: today.toISOString().split('T')[0] },
    { label: 'Ce mois',     debut: firstDay,                                                                  fin: today.toISOString().split('T')[0] },
    { label: '3 mois',      debut: new Date(today.getFullYear(), today.getMonth() - 2, 1).toISOString().split('T')[0], fin: today.toISOString().split('T')[0] },
  ];

  const maxCA = data?.series ? Math.max(...data.series.map((s: any) => s.ca), 1) : 1;

  return (
    <ScrollView style={rca.container}>
      <View style={rca.header}>
        <TouchableOpacity onPress={goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={rca.title}>Chiffre d'affaires</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={rca.quickFilters}>
        {PERIODES.map(p => (
          <TouchableOpacity key={p.label}
            style={[rca.quickChip, dateDebut === p.debut && dateFin === p.fin && rca.quickChipActive]}
            onPress={() => { setDateDebut(p.debut); setDateFin(p.fin); }}>
            <Text style={[rca.quickText, dateDebut === p.debut && dateFin === p.fin && { color: '#fff' }]}>
              {p.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={rca.groupFilters}>
        {(['jour', 'semaine', 'mois'] as const).map(g => (
          <TouchableOpacity key={g} style={[rca.groupChip, grouper === g && rca.groupChipActive]}
            onPress={() => setGrouper(g)}>
            <Text style={[rca.groupText, grouper === g && { color: '#fff' }]}>{g}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={rca.loading}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : data ? (
        <>
          <View style={rca.kpiRow}>
            <View style={rca.kpiCard}>
              <Text style={rca.kpiLabel}>CA période</Text>
              <Text style={rca.kpiValue}>{format(data.ca_total)}</Text>
              <Text style={[rca.evolution, { color: (data.evolution_pct ?? 0) >= 0 ? COLORS.primary : COLORS.danger }]}>
                {`${(data.evolution_pct ?? 0) >= 0 ? '▲' : '▼'} ${Math.abs(data.evolution_pct ?? 0)}%`}
              </Text>
            </View>
            <View style={rca.kpiCard}>
              <Text style={rca.kpiLabel}>Période précédente</Text>
              <Text style={[rca.kpiValue, { color: COLORS.gray, fontSize: 18 }]}>{format(data.ca_precedent)}</Text>
            </View>
          </View>

          <Text style={rca.sectionTitle}>{`Évolution (${data.series?.length ?? 0} périodes)`}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={rca.barChart}>
            {data.series?.map((row: any, i: number) => (
              <View key={i} style={rca.barItem}>
                <Text style={rca.barValue}>{format(row.ca)}</Text>
                <View style={rca.barTrack}>
                  <View style={[rca.barFill, { height: Math.max(4, (row.ca / maxCA) * 100) }]} />
                </View>
                <Text style={rca.barLabel} numberOfLines={1}>{(row.periode ?? '').slice(5)}</Text>
                <Text style={rca.barSub}>{`${row.nb_ventes} vte`}</Text>
              </View>
            ))}
          </ScrollView>

          <Text style={rca.sectionTitle}>Détail</Text>
          {data.series?.map((row: any, i: number) => (
            <View key={i} style={rca.detailRow}>
              <Text style={rca.detailDate}>{row.periode}</Text>
              <View style={rca.detailRight}>
                <Text style={rca.detailCA}>{format(row.ca)}</Text>
                <Text style={rca.detailSub}>{`${row.nb_ventes} ventes`}</Text>
              </View>
            </View>
          ))}
        </>
      ) : null}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const rca = StyleSheet.create({
  container:    { flex: 1, backgroundColor: COLORS.background },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:        { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  quickFilters: { flexDirection: 'row', padding: 12, gap: 8, flexWrap: 'wrap' },
  quickChip:    { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#fff' },
  quickChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  quickText:    { fontSize: 13, color: COLORS.gray },
  groupFilters: { flexDirection: 'row', paddingHorizontal: 12, gap: 8, marginBottom: 4 },
  groupChip:    { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#fff' },
  groupChipActive: { backgroundColor: COLORS.secondary, borderColor: COLORS.secondary },
  groupText:    { fontSize: 12, color: COLORS.gray },
  loading:      { padding: 40, justifyContent: 'center', alignItems: 'center' },
  kpiRow:       { flexDirection: 'row', gap: 8, padding: 12 },
  kpiCard:      { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 14, elevation: 2 },
  kpiLabel:     { fontSize: 12, color: COLORS.gray },
  kpiValue:     { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary, marginTop: 4 },
  evolution:    { fontSize: 13, fontWeight: '600', marginTop: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginHorizontal: 16, marginTop: 16, marginBottom: 8 },
  barChart:     { paddingHorizontal: 16, paddingBottom: 8, gap: 8, alignItems: 'flex-end' },
  barItem:      { alignItems: 'center', width: 52 },
  barValue:     { fontSize: 8, color: COLORS.gray, marginBottom: 2, textAlign: 'center' },
  barTrack:     { width: 32, height: 100, justifyContent: 'flex-end', backgroundColor: COLORS.grayLight, borderRadius: 4, overflow: 'hidden' },
  barFill:      { width: '100%', backgroundColor: COLORS.primary, borderRadius: 4 },
  barLabel:     { fontSize: 9, color: COLORS.gray, marginTop: 4, width: 50, textAlign: 'center' },
  barSub:       { fontSize: 8, color: COLORS.gray },
  detailRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 4, borderRadius: 8, padding: 12, elevation: 1 },
  detailDate:   { fontSize: 13, color: COLORS.secondary },
  detailRight:  { alignItems: 'flex-end' },
  detailCA:     { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  detailSub:    { fontSize: 11, color: COLORS.gray },
});
