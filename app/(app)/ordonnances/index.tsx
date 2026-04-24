
// ─────────────────────────────────────────────
// app/(app)/ordonnances/index.tsx
// ─────────────────────────────────────────────
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ordonnanceService } from '../../../src/services/ordonnanceService';
import { Ordonnance } from '../../../src/types';
import { formatDate, formatDateTime } from '../../../src/utils/formatters';
import { StatutBadge } from '../../../src/components/shared/StatutBadge';
import { SearchBar } from '../../../src/components/shared/SearchBar';
import { EmptyState } from '../../../src/components/shared/EmptyState';
import { COLORS } from '../../../src/constants/colors';
 
const STATUTS_ORD = ['Tous', 'en_attente', 'dispensee', 'partiellement_dispensee', 'expiree'];
 
export default function OrdonnancesScreen() {
  const router = useRouter();
  const [ordonnances, setOrdonnances] = useState<Ordonnance[]>([]);
  const [filtered, setFiltered] = useState<Ordonnance[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [activeStatut, setActiveStatut] = useState('Tous');
 
  const load = useCallback(async () => {
    try {
      const res = await ordonnanceService.getOrdonnances();
      setOrdonnances(res.data);
      setFiltered(res.data);
    } catch { Alert.alert('Erreur', 'Impossible de charger les ordonnances'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
 
  useEffect(() => { load(); }, []);
  useEffect(() => {
    let data = ordonnances;
    if (activeStatut !== 'Tous') data = data.filter(o => o.statut === activeStatut);
    if (search) data = data.filter(o =>
      (o.medecin_nom || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.patient_nom || '').toLowerCase().includes(search.toLowerCase()) ||
      o.code.toLowerCase().includes(search.toLowerCase())
    );
    setFiltered(data);
  }, [search, activeStatut, ordonnances]);
 
  if (loading) return <View style={os.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
 
  return (
    <View style={os.container}>
      <View style={os.header}>
        <Text style={os.title}>Ordonnances</Text>
        <TouchableOpacity style={os.addBtn} onPress={() => router.push('/(app)/ordonnances/ajouter' as any)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
 
      <SearchBar value={search} onChangeText={setSearch} placeholder="Médecin, patient, code..." />
 
      <FlatList horizontal data={STATUTS_ORD} keyExtractor={s => s}
        showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[os.chip, activeStatut === item && os.chipActive]}
            onPress={() => setActiveStatut(item)}
          >
            <Text style={[os.chipText, activeStatut === item && os.chipTextActive]}>{item === 'Tous' ? 'Tous' : item.replace(/_/g, ' ')}</Text>
          </TouchableOpacity>
        )}
      />
 
      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListEmptyComponent={<EmptyState icon="medkit-outline" title="Aucune ordonnance" subtitle="Ajoutez votre première ordonnance" />}
        renderItem={({ item }) => {
          const isExpired = item.date_expiration && new Date(item.date_expiration) < new Date();
          return (
            <TouchableOpacity style={os.card} onPress={() => router.push(`/(app)/ordonnances/${item.id}` as any)}>
              <View style={os.cardIcon}>
                <Ionicons name="medkit" size={22} color={COLORS.primary} />
              </View>
              <View style={os.cardContent}>
                <View style={os.cardTop}>
                  <Text style={os.code}>{item.code}</Text>
                  <StatutBadge statut={item.statut} />
                </View>
                <Text style={os.medecin}>{item.medecin_nom || 'Médecin non précisé'}</Text>
                <Text style={os.patient}>{item.patient_nom || `Client #${item.id_client}` || 'Patient non précisé'}</Text>
                <View style={os.dates}>
                  <Text style={os.dateText}>Prescrit: {formatDate(item.date_prescription)}</Text>
                  {item.date_expiration && (
                    <Text style={[os.dateText, isExpired && os.dateExpired]}>
                      Exp: {formatDate(item.date_expiration)}
                    </Text>
                  )}
                </View>
                <Text style={os.nbMeds}>{item.lignes.length} médicament{item.lignes.length > 1 ? 's' : ''}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}
 
const os = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  addBtn: { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, color: COLORS.gray },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  card: { flexDirection: 'row', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 10, padding: 12, elevation: 1 },
  cardIcon: { width: 44, height: 44, borderRadius: 10, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  cardContent: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  code: { fontSize: 13, fontWeight: '700', color: COLORS.secondary },
  medecin: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  patient: { fontSize: 13, color: COLORS.gray, marginTop: 2 },
  dates: { flexDirection: 'row', gap: 12, marginTop: 4 },
  dateText: { fontSize: 11, color: COLORS.gray },
  dateExpired: { color: COLORS.danger, fontWeight: '600' },
  nbMeds: { fontSize: 12, color: COLORS.primary, marginTop: 4, fontWeight: '600' },
});