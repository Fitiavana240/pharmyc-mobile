
// app/(app)/rapports/cloture.tsx — Pharmy-C v4.2 — useDevise
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { rapportService } from '../../../src/services/rapportService';
import { COLORS }          from '../../../src/constants/colors';
import { useDevise }       from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';

export default function ClotureJournaliereScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { format } = useDevise();
  const [data,    setData]    = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [date,    setDate]    = useState(new Date().toISOString().split('T')[0]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await rapportService.getCloture(date);
      setData((res as any)?.data ?? res);
    } catch { Alert.alert('Erreur', 'Impossible de charger la clôture'); }
    finally  { setLoading(false); }
  };

  useEffect(() => { load(); }, [date]);

  const goToDate = (offset: number) => {
    const d = new Date(date);
    d.setDate(d.getDate() + offset);
    setDate(d.toISOString().split('T')[0]);
  };

  const resume   = data?.resume ?? {};
  const paiements = data?.par_moyen_paiement ?? [];
  const vendeurs  = data?.par_vendeur ?? [];

  if (loading) return <View style={cl.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;

  return (
    <ScrollView style={cl.container}>
      <View style={cl.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={cl.title}>Clôture journalière</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={cl.dateNav}>
        <TouchableOpacity onPress={() => goToDate(-1)} style={cl.dateBtn}>
          <Ionicons name="chevron-back" size={20} color={COLORS.primary} />
        </TouchableOpacity>
        <Text style={cl.dateText}>
          {new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </Text>
        <TouchableOpacity
          onPress={() => goToDate(1)} style={cl.dateBtn}
          disabled={date >= new Date().toISOString().split('T')[0]}
        >
          <Ionicons name="chevron-forward" size={20}
            color={date >= new Date().toISOString().split('T')[0] ? COLORS.grayLight : COLORS.primary} />
        </TouchableOpacity>
      </View>

      <View style={cl.kpiGrid}>
        {[
          { label: 'CA brut',     value: format(resume.ca_brut || 0),          icon: 'cash-outline',           color: COLORS.primary  },
          { label: 'Encaissé',    value: format(resume.total_encaisse || 0),    icon: 'checkmark-circle-outline', color: COLORS.info   },
          { label: 'Impayé',      value: format(resume.total_impaye || 0),      icon: 'alert-circle-outline',   color: resume.total_impaye > 0 ? COLORS.danger : COLORS.gray },
          { label: 'Ticket moyen',value: format(resume.ticket_moyen || 0),      icon: 'receipt-outline',        color: '#9b59b6'       },
        ].map(kpi => (
          <View key={kpi.label} style={cl.kpiCard}>
            <Ionicons name={kpi.icon as any} size={22} color={kpi.color} />
            <Text style={[cl.kpiValue, { color: kpi.color }]}>{kpi.value}</Text>
            <Text style={cl.kpiLabel}>{kpi.label}</Text>
          </View>
        ))}
      </View>

      <View style={cl.countersRow}>
        <View style={cl.counter}>
          <Text style={cl.counterNum}>{resume.nb_ventes ?? 0}</Text>
          <Text style={cl.counterLabel}>Ventes confirmées</Text>
        </View>
        {(resume.nb_annulees ?? 0) > 0 && (
          <View style={cl.counter}>
            <Text style={[cl.counterNum, { color: COLORS.danger }]}>{resume.nb_annulees}</Text>
            <Text style={cl.counterLabel}>Annulées</Text>
          </View>
        )}
      </View>

      {paiements.length > 0 && (
        <>
          <Text style={cl.sectionTitle}>Encaissements par moyen</Text>
          {paiements.map((p: any) => (
            <View key={p.moyen} style={cl.paiRow}>
              <View style={cl.paiLeft}>
                <Ionicons name="card-outline" size={18} color={COLORS.gray} />
                <Text style={cl.paiMoyen}>{p.moyen}</Text>
                <Text style={cl.paiCount}>
                  {`${p.nb_transactions} transaction${p.nb_transactions > 1 ? 's' : ''}`}
                </Text>
              </View>
              <Text style={cl.paiTotal}>{format(p.total)}</Text>
            </View>
          ))}
        </>
      )}

      {vendeurs.length > 0 && (
        <>
          <Text style={cl.sectionTitle}>Performance par vendeur</Text>
          {vendeurs.map((v: any) => (
            <View key={v.vendeur} style={cl.vendeurRow}>
              <View style={cl.vendeurAvatar}>
                <Text style={cl.vendeurAvatarText}>{(v.vendeur || '?').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={cl.vendeurInfo}>
                <Text style={cl.vendeurNom}>{v.vendeur}</Text>
                <Text style={cl.vendeurStats}>{`${v.nb_ventes} vente${v.nb_ventes > 1 ? 's' : ''}`}</Text>
              </View>
              <Text style={cl.vendeurCA}>{format(v.ca)}</Text>
            </View>
          ))}
        </>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const cl = StyleSheet.create({
  container:       { flex: 1, backgroundColor: COLORS.background },
  centered:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:           { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  dateNav:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  dateBtn:         { padding: 4 },
  dateText:        { fontSize: 14, fontWeight: '600', color: COLORS.secondary, textAlign: 'center', flex: 1, textTransform: 'capitalize' },
  kpiGrid:         { flexDirection: 'row', flexWrap: 'wrap', padding: 8, gap: 8 },
  kpiCard:         { backgroundColor: '#fff', borderRadius: 12, padding: 16, width: '47%', alignItems: 'center', elevation: 2 },
  kpiValue:        { fontSize: 18, fontWeight: 'bold', marginTop: 8, textAlign: 'center' },
  kpiLabel:        { fontSize: 11, color: COLORS.gray, textAlign: 'center', marginTop: 4 },
  countersRow:     { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#fff', padding: 16, marginTop: 8 },
  counter:         { alignItems: 'center' },
  counterNum:      { fontSize: 28, fontWeight: 'bold', color: COLORS.secondary },
  counterLabel:    { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  sectionTitle:    { fontSize: 13, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginHorizontal: 16, marginTop: 20, marginBottom: 8 },
  paiRow:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6, borderRadius: 10, padding: 14, elevation: 1 },
  paiLeft:         { flexDirection: 'row', alignItems: 'center', gap: 10 },
  paiMoyen:        { fontSize: 14, fontWeight: '600', color: COLORS.secondary, textTransform: 'capitalize' },
  paiCount:        { fontSize: 11, color: COLORS.gray },
  paiTotal:        { fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  vendeurRow:      { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6, borderRadius: 10, padding: 12, elevation: 1 },
  vendeurAvatar:   { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  vendeurAvatarText:{ fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  vendeurInfo:     { flex: 1 },
  vendeurNom:      { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  vendeurStats:    { fontSize: 12, color: COLORS.gray },
  vendeurCA:       { fontSize: 15, fontWeight: 'bold', color: COLORS.primary },
});
