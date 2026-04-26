// app/(app)/rapports/clients-top.tsx — Pharmy-C v4.2 — useDevise
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { rapportService } from '../../../src/services/rapportService';
import { COLORS }          from '../../../src/constants/colors';
import { useDevise }       from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function RapportClientsTopScreen() {
  const router     = useRouter();
  const history    = useNavigationHistory();
  const { format } = useDevise();
  const today      = new Date();
  const [data, setData]     = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const debut = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const fin   = today.toISOString().split('T')[0];
    rapportService.getClientsTop({ date_debut: debut, date_fin: fin, top_n: 15 })
      .then(res  => setData((res as any)?.data ?? res))
      .catch(()  => Alert.alert('Erreur', 'Impossible de charger'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <View style={rct.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;

  return (
    <ScrollView style={rct.container}>
      <View style={rct.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={rct.title}>Top clients</Text>
        <View style={{ width: 24 }} />
      </View>

      {(data?.clients ?? []).map((c: any, i: number) => (
        <View key={c.id} style={rct.row}>
          <View style={rct.avatar}>
            <Text style={rct.avatarText}>{(c.nom || '?').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={rct.info}>
            <View style={rct.nameRow}>
              <Text style={rct.nom}>{c.nom}</Text>
              <Text style={[rct.rank, i < 3 && { color: ['#f1c40f', '#95a5a6', '#cd7f32'][i] }]}>
                {`#${i + 1}`}
              </Text>
            </View>
            {!!c.telephone && <Text style={rct.tel}>{c.telephone}</Text>}
            <Text style={rct.sub}>{`${c.nb_ventes} vente${c.nb_ventes > 1 ? 's' : ''}`}</Text>
          </View>
          <View style={rct.right}>
            <Text style={rct.ca}>{format(c.ca_total)}</Text>
            {c.impaye_total > 0 && <Text style={rct.impaye}>{`-${format(c.impaye_total)}`}</Text>}
          </View>
        </View>
      ))}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const rct = StyleSheet.create({
  container:  { flex: 1, backgroundColor: COLORS.background },
  centered:   { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:      { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  row:        { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6, borderRadius: 10, padding: 12, elevation: 1, marginTop: 4 },
  avatar:     { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { fontSize: 18, fontWeight: 'bold', color: COLORS.primary },
  info:       { flex: 1 },
  nameRow:    { flexDirection: 'row', justifyContent: 'space-between' },
  nom:        { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  rank:       { fontSize: 14, fontWeight: 'bold', color: COLORS.gray },
  tel:        { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  sub:        { fontSize: 11, color: COLORS.gray, marginTop: 3 },
  right:      { alignItems: 'flex-end' },
  ca:         { fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  impaye:     { fontSize: 11, color: COLORS.danger, marginTop: 2 },
});