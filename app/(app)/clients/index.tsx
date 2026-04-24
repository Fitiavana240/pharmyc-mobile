 
// ─────────────────────────────────────────────
// app/(app)/clients/index.tsx
// ─────────────────────────────────────────────
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { clientService } from '../../../src/services/clientService';
import { Client } from '../../../src/types';
import { SearchBar } from '../../../src/components/shared/SearchBar';
import { EmptyState } from '../../../src/components/shared/EmptyState';
import { COLORS } from '../../../src/constants/colors';
import { showError } from '@/src/utils/notification';
 
export default function ClientsIndexScreen() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [filtered, setFiltered] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
 
  const load = useCallback(async () => {
    try {
      const res = await clientService.getClients();
      setClients(res.data);
      setFiltered(res.data);
    } catch (error: any) {
-     Alert.alert('Erreur', 'Impossible de charger les clients');
+     showError(error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
 
  useEffect(() => { load(); }, []);
 
  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(
      q
        ? clients.filter(c =>
            c.nom.toLowerCase().includes(q) ||
            (c.telephone || '').includes(q) ||
            (c.email || '').toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q)
          )
        : clients
    );
  }, [search, clients]);
 
  if (loading) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }
 
  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>Clients</Text>
        <Text style={s.count}>{clients.length}</Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={s.addBtn}
          onPress={() => router.push('/(app)/clients/ajouter' as any)}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
 
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Rechercher un client..."
      />
 
      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="Aucun client trouvé"
            subtitle={search ? 'Essayez un autre mot-clé' : 'Ajoutez votre premier client'}
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.card}
            onPress={() => router.push(`/(app)/clients/${item.id}` as any)}
            activeOpacity={0.7}
          >
            {/* Avatar */}
            <View style={s.avatar}>
              <Text style={s.avatarText}>
                {item.nom.charAt(0).toUpperCase()}
              </Text>
            </View>
 
            {/* Info */}
            <View style={s.info}>
              <Text style={s.nom}>{item.nom}</Text>
              <View style={s.detailRow}>
                {item.telephone ? (
                  <View style={s.detailItem}>
                    <Ionicons name="call-outline" size={12} color={COLORS.gray} />
                    <Text style={s.detailText}>{item.telephone}</Text>
                  </View>
                ) : null}
                {item.email ? (
                  <View style={s.detailItem}>
                    <Ionicons name="mail-outline" size={12} color={COLORS.gray} />
                    <Text style={s.detailText} numberOfLines={1}>{item.email}</Text>
                  </View>
                ) : null}
              </View>
            </View>
 
            {/* Code + flèche */}
            <View style={s.right}>
              <Text style={s.code}>{item.code}</Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.grayLight} />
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
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  count: {
    fontSize: 14, color: '#fff', fontWeight: '700',
    backgroundColor: COLORS.primary,
    borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1,
    marginLeft: 8, overflow: 'hidden',
  },
  addBtn: {
    backgroundColor: COLORS.primary, width: 38, height: 38,
    borderRadius: 19, justifyContent: 'center', alignItems: 'center',
  },
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16, marginBottom: 8,
    borderRadius: 12, padding: 13,
    elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.06,
    shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  avatar: {
    width: 46, height: 46, borderRadius: 23,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { fontSize: 20, fontWeight: 'bold', color: COLORS.primary },
  info: { flex: 1 },
  nom: { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  detailRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  detailText: { fontSize: 12, color: COLORS.gray },
  right: { alignItems: 'flex-end', gap: 4 },
  code: { fontSize: 11, color: COLORS.gray },
});
 