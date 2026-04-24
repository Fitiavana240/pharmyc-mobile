//app/(app)/admin/pharmacies.tsx — Pharmy-C v4.3 CORRIGÉ
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminService } from '../../../src/services/adminService';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function AdminPharmaciesScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const [pharmacies, setPharmacies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const load = async () => {
    try {
      const res = await adminService.getPharmacies({ search: search || undefined });
      const data = (res as any)?.data?.items ?? (res as any)?.data ?? [];
      setPharmacies(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, [search]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Pharmacies</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={COLORS.gray} />
        <TextInput style={styles.searchInput} placeholder="Rechercher..." value={search} onChangeText={setSearch} />
      </View>

      <FlatList
        data={pharmacies}
        keyExtractor={item => String(item.pharmacie_id || item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => history.push(`/(app)/admin/pharmacies/${item.pharmacie_id || item.id}` as any)}>
            <View style={styles.cardLeft}>
              <Text style={styles.nom}>{item.pharmacie_nom || item.nom}</Text>
              <Text style={styles.email}>{item.pharmacie_email || item.email}</Text>
              <View style={styles.statutRow}>
                <View style={[styles.statutDot, { backgroundColor: item.actif ? COLORS.primary : COLORS.danger }]} />
                <Text style={styles.statutText}>{item.statut === 'actif' ? 'Actif' : item.statut === 'essai' ? 'Essai' : item.statut === 'expire' ? 'Expiré' : 'Suspendu'}</Text>
                {item.alerte_expiration && <Text style={styles.alerte}>⚠️ Expire bientôt</Text>}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.gray} />
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.secondary, textAlign: 'center' },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', margin: 12, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: COLORS.border },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: COLORS.secondary },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 12, marginBottom: 8, borderRadius: 8, padding: 12, elevation: 1 },
  cardLeft: { flex: 1 },
  nom: { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  email: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  statutRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statutDot: { width: 8, height: 8, borderRadius: 4 },
  statutText: { fontSize: 12, color: COLORS.gray },
  alerte: { fontSize: 11, color: COLORS.warning, marginLeft: 8 },
});