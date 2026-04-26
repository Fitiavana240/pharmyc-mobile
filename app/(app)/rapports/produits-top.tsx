
// app/(app)/rapports/produits-top.tsx — Pharmy-C v4.2 — useDevise
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { rapportService } from '../../../src/services/rapportService';
import { COLORS }          from '../../../src/constants/colors';
import { useDevise }       from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function RapportProduitsTopScreen() {
  const router     = useRouter();
  const history    = useNavigationHistory();
  const { format } = useDevise();
  const today      = new Date();
  const [dateDebut] = useState(new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0]);
  const [dateFin]   = useState(today.toISOString().split('T')[0]);
  const [critere,   setCritere] = useState<'quantite'|'ca'>('ca');
  const [data,      setData]    = useState<any>(null);
  const [loading,   setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res  = await rapportService.getProduitsTop({ date_debut: dateDebut, date_fin: dateFin, top_n: 15, critere });
      setData((res as any)?.data ?? res);
    } catch { Alert.alert('Erreur', 'Impossible de charger'); }
    finally  { setLoading(false); }
  };

  useEffect(() => { load(); }, [critere]);

  const maxVal = data?.produits?.length
    ? Math.max(...data.produits.map((p: any) => critere === 'ca' ? p.ca : p.quantite_vendue), 1)
    : 1;

  return (
    <ScrollView style={rpt.container}>
      <View style={rpt.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={rpt.title}>Top produits</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={rpt.critereRow}>
        {(['ca', 'quantite'] as const).map(c => (
          <TouchableOpacity key={c} style={[rpt.critereChip, critere === c && rpt.critereChipActive]}
            onPress={() => setCritere(c)}>
            <Text style={[rpt.critereText, critere === c && { color: '#fff' }]}>
              {c === 'ca' ? 'Par CA' : 'Par quantité'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={rpt.loading}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : (
        (data?.produits ?? []).map((p: any, i: number) => {
          const val = critere === 'ca' ? p.ca : p.quantite_vendue;
          const pct = (val / maxVal) * 100;
          return (
            <View key={p.id ?? i} style={rpt.row}>
              <View style={rpt.rank}>
                <Text style={[rpt.rankNum, i < 3 && { color: ['#f1c40f', '#95a5a6', '#cd7f32'][i] }]}>
                  {`#${i + 1}`}
                </Text>
              </View>
              <View style={rpt.info}>
                <Text style={rpt.nom} numberOfLines={1}>{p.nom}</Text>
                {!!p.categorie && <Text style={rpt.cat}>{p.categorie}</Text>}
                <View style={rpt.progressBar}>
                  <View style={[rpt.progressFill, { width: `${Math.round(pct)}%` as any }]} />
                </View>
                <Text style={rpt.sub}>{`${p.nb_ventes} vente${p.nb_ventes > 1 ? 's' : ''} · ${p.quantite_vendue} pcs`}</Text>
              </View>
              <Text style={rpt.val}>
                {critere === 'ca' ? format(p.ca) : `${p.quantite_vendue} pcs`}
              </Text>
            </View>
          );
        })
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const rpt = StyleSheet.create({
  container:       { flex: 1, backgroundColor: COLORS.background },
  header:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:           { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  critereRow:      { flexDirection: 'row', padding: 12, gap: 8 },
  critereChip:     { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#fff' },
  critereChipActive:{ backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  critereText:     { fontSize: 13, color: COLORS.gray, fontWeight: '500' },
  loading:         { padding: 40, alignItems: 'center' },
  row:             { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6, borderRadius: 10, padding: 12, elevation: 1, marginTop: 2 },
  rank:            { width: 36, alignItems: 'center' },
  rankNum:         { fontSize: 16, fontWeight: 'bold', color: COLORS.gray },
  info:            { flex: 1, marginHorizontal: 10 },
  nom:             { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  cat:             { fontSize: 11, color: COLORS.gray, marginBottom: 4 },
  progressBar:     { height: 4, backgroundColor: COLORS.grayLight, borderRadius: 2, overflow: 'hidden', marginBottom: 4 },
  progressFill:    { height: '100%', backgroundColor: COLORS.primary, borderRadius: 2 },
  sub:             { fontSize: 11, color: COLORS.gray },
  val:             { fontSize: 14, fontWeight: '700', color: COLORS.primary, textAlign: 'right', minWidth: 80 },
});


