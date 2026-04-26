

// ─────────────────────────────────────────────
// app/(app)/retours/index.tsx
// ─────────────────────────────────────────────
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { retourService } from '../../../src/services/retourService';
import { Retour } from '../../../src/types';
import { formatCurrency, formatDateTime } from '../../../src/utils/formatters';
import { StatutBadge } from '../../../src/components/shared/StatutBadge';
import { EmptyState } from '../../../src/components/shared/EmptyState';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
 
export default function RetoursScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const [retours, setRetours] = useState<Retour[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeStatut, setActiveStatut] = useState('Tous');
 
  const STATUTS = ['Tous', 'en_attente', 'approuve', 'rejete', 'rembourse'];
 
  const load = useCallback(async () => {
    try {
      const res = await retourService.getRetours();
      setRetours(res.data);
    } catch { Alert.alert('Erreur', 'Impossible de charger les retours'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
 
  useEffect(() => { load(); }, []);
 
  const filtered = activeStatut === 'Tous' ? retours : retours.filter(r => r.statut === activeStatut);
 
  if (loading) return <View style={rts.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
 
  return (
    <View style={rts.container}>
      <View style={rts.header}>
        <Text style={rts.title}>Retours produit</Text>
        <TouchableOpacity style={rts.addBtn} onPress={() => history.push('/(app)/retours/ajouter')}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
 
      <FlatList horizontal data={STATUTS} keyExtractor={s => s}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[rts.chip, activeStatut === item && rts.chipActive]}
            onPress={() => setActiveStatut(item)}
          >
            <Text style={[rts.chipText, activeStatut === item && rts.chipTextActive]}>
              {item === 'Tous' ? 'Tous' : item.replace(/_/g, ' ')}
            </Text>
          </TouchableOpacity>
        )}
      />
 
      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListEmptyComponent={<EmptyState icon="return-down-back-outline" title="Aucun retour" subtitle="Aucun retour produit enregistré" />}
        renderItem={({ item }) => (
          <TouchableOpacity style={rts.card} onPress={() => history.push(`/(app)/retours/${item.id}` as any)}>
            <View style={rts.cardTop}>
              <Text style={rts.code}>{item.code}</Text>
              <StatutBadge statut={item.statut} />
            </View>
            <Text style={rts.motif} numberOfLines={1}>{item.motif}</Text>
            <View style={rts.cardBottom}>
              <Text style={rts.date}>{formatDateTime(item.date_retour)}</Text>
              <Text style={rts.montant}>{formatCurrency(item.montant_total)}</Text>
            </View>
            <Text style={rts.nbLignes}>{item.lignes.length} produit{item.lignes.length > 1 ? 's' : ''}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
 
const rts = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  addBtn: { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, color: COLORS.gray },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  card: { backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 10, padding: 14, elevation: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  code: { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  motif: { fontSize: 13, color: COLORS.gray, marginBottom: 6 },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between' },
  date: { fontSize: 11, color: COLORS.gray },
  montant: { fontSize: 15, fontWeight: 'bold', color: COLORS.danger },
  nbLignes: { fontSize: 11, color: COLORS.primary, marginTop: 4 },
});

