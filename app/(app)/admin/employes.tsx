import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminService } from '../../../src/services/adminService';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function AdminEmployesScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const [employes, setEmployes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const load = async () => {
    try {
      const res = await adminService.getEmployes({ search: search || undefined });
      const data = (res as any)?.data?.items ?? (res as any)?.data ?? [];
      setEmployes(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, [search]);

  const toggleActif = async (userId: number, current: boolean) => {
    Alert.alert('Confirmation', `Voulez-vous ${current ? 'désactiver' : 'activer'} cet employé ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Confirmer',
        onPress: async () => {
          try {
            await adminService.activerEmploye(userId, !current);
            load();
          } catch (e) {
            Alert.alert('Erreur', 'Impossible de modifier');
          }
        },
      },
    ]);
  };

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
        <Text style={styles.title}>Employés</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={COLORS.gray} />
        <TextInput style={styles.searchInput} placeholder="Rechercher..." value={search} onChangeText={setSearch} />
      </View>

      <FlatList
        data={employes}
        keyExtractor={item => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardLeft}>
              <Text style={styles.nom}>{item.nom}</Text>
              <Text style={styles.email}>{item.email}</Text>
              <Text style={styles.pharmacie}>Pharmacie : {item.pharmacie_nom || '—'}</Text>
              <Text style={styles.role}>Rôle : {item.role}</Text>
            </View>
            <View style={styles.cardRight}>
              <TouchableOpacity
                style={[styles.statusBtn, { backgroundColor: item.est_actif ? COLORS.primaryLight : '#fdedec' }]}
                onPress={() => toggleActif(item.id, item.est_actif)}
              >
                <Text style={[styles.statusText, { color: item.est_actif ? COLORS.primary : COLORS.danger }]}>
                  {item.est_actif ? 'Actif' : 'Inactif'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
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
  pharmacie: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  role: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  cardRight: { justifyContent: 'center' },
  statusBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  statusText: { fontSize: 12, fontWeight: '600' },
});