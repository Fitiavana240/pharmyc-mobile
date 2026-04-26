// app/(app)/fournisseurs/index.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fournisseurService } from '../../../src/services/fournisseurService';
import { Fournisseur } from '../../../src/types';
import { SearchBar } from '../../../src/components/shared/SearchBar';
import { EmptyState } from '../../../src/components/shared/EmptyState';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '../../../src/context/NavigationHistoryContext';

export default function FournisseursScreen() {
  const history = useNavigationHistory();
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [filtered, setFiltered] = useState<Fournisseur[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fournisseurService.getFournisseurs();
      const data = (res as any)?.data ?? res;
      setFournisseurs(Array.isArray(data) ? data : []);
      setFiltered(Array.isArray(data) ? data : []);
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de charger les fournisseurs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const q = search.toLowerCase().trim();
    if (!q) setFiltered(fournisseurs);
    else setFiltered(fournisseurs.filter(f => f.nom.toLowerCase().includes(q)));
  }, [search, fournisseurs]);

  if (loading) return (
    <View style={s.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Fournisseurs</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => history.push('/(app)/fournisseurs/ajouter')}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Rechercher..." />

      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[COLORS.primary]} />
        }
        ListEmptyComponent={<EmptyState icon="business-outline" title="Aucun fournisseur" />}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.card} onPress={() => history.push(`/(app)/fournisseurs/${item.id}`)} activeOpacity={0.7}>
            <View style={s.iconBox}><Ionicons name="business" size={22} color={COLORS.primary} /></View>
            <View style={s.info}>
              <Text style={s.nom}>{item.nom}</Text>
              {item.contact_nom && <Text style={s.detail}>{item.contact_nom}</Text>}
              {item.telephone && <Text style={s.detail}><Ionicons name="call-outline" size={12} /> {item.telephone}</Text>}
              {item.conditions_paiement && <Text style={s.condPay}>Paiement: {item.conditions_paiement}</Text>}
            </View>
            <View style={s.actionsColumn}>
              <TouchableOpacity style={s.achatsButton} onPress={(e) => { e.stopPropagation(); history.push(`/(app)/fournisseurs/${item.id}/prix`); }}>
                <Ionicons name="list-outline" size={14} color={COLORS.primary} />
                <Text style={s.achatsButtonText}>Achats</Text>
              </TouchableOpacity>
              <View style={[s.actifBadge, { backgroundColor: item.actif ? COLORS.primaryLight : COLORS.grayLight }]}>
                <Text style={{ fontSize: 11, color: item.actif ? COLORS.primary : COLORS.gray }}>{item.actif ? 'Actif' : 'Inactif'}</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  addBtn: { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 10, padding: 12, elevation: 1 },
  iconBox: { width: 44, height: 44, borderRadius: 10, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  info: { flex: 1 },
  nom: { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  detail: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  condPay: { fontSize: 11, color: COLORS.info, marginTop: 3 },
  actionsColumn: { alignItems: 'flex-end', gap: 6 },
  achatsButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16, borderWidth: 1, borderColor: COLORS.primary, backgroundColor: '#fff' },
  achatsButtonText: { fontSize: 11, color: COLORS.primary, fontWeight: '500' },
  actifBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
});