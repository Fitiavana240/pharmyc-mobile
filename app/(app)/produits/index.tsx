
// ============================================================
// CORRECTION — app/(app)/produits/index.tsx

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { produitService } from '../../../src/services/produitService';
import { Produit } from '../../../src/types';
import { formatDate } from '../../../src/utils/formatters';
import { SearchBar } from '../../../src/components/shared/SearchBar';
import { EmptyState } from '../../../src/components/shared/EmptyState';
import { COLORS } from '../../../src/constants/colors';
import { useAuth } from '../../../src/context/AuthContext';
import { ROLES } from '../../../src/constants/roles';
import { API_BASE_URL } from '../../../src/constants/config';
import { useDevise } from '../../../src/context/DeviseContext'; // ✅ CORRIGÉ
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
//import { useBackNavigation } from '@/src/hooks/useBackNavigation';

export default function ProduitsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { format } = useDevise();
  const isProprietaire = user?.role === ROLES.PROPRIETAIRE || user?.role === ROLES.ADMIN;
  //const { goBack } = useBackNavigation('/(app)/produits');
  const [produits, setProduits]     = useState<Produit[]>([]);
  const [filtered, setFiltered]     = useState<Produit[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch]         = useState('');

  const history = useNavigationHistory();

  const load = useCallback(async () => {
    try {
      const res = await produitService.getProduits();
      setProduits(res.data);
      setFiltered(res.data);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les produits');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(q
      ? produits.filter(p =>
          p.nom.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          (p.categorie || '').toLowerCase().includes(q)
        )
      : produits
    );
  }, [search, produits]);

  const handleDelete = (item: Produit) => {
    Alert.alert('Supprimer ?', `"${item.nom}" sera supprimé.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive',
        onPress: async () => {
          try {
            await produitService.deleteProduit(item.id);
            setProduits(prev => prev.filter(p => p.id !== item.id));
          } catch (e: any) {
            Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de supprimer');
          }
        },
      },
    ]);
  };

  const getStockBadge = (p: Produit) => {
    if (!p.stock_total_piece)                  return { color: COLORS.danger,  label: 'Rupture' };
    if (p.stock_total_piece <= p.seuil_alerte) return { color: COLORS.warning, label: 'Faible'  };
    return                                            { color: COLORS.primary, label: 'OK'      };
  };

  if (loading) {
    return <View style={pl.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <View style={pl.container}>
      <View style={pl.header}>
        <Text style={pl.title}>Produits</Text>
        {isProprietaire && (
          <TouchableOpacity style={pl.addBtn}
            onPress={() => history.push('/(app)/produits/ajouter' as any)}>
            <Ionicons name="add" size={22} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Nom, code, catégorie..." />

      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingVertical: 8 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="cube-outline"
            title="Aucun produit"
            subtitle={isProprietaire ? 'Appuyez sur + pour ajouter' : undefined}
          />
        }
        renderItem={({ item }) => {
          const badge    = getStockBadge(item);
          const imageUrl = (item as any).image_url
            ? `${API_BASE_URL}${(item as any).image_url}`
            : null;

          return (
            <TouchableOpacity
              style={pl.card}
              onPress={() => history.push(`/(app)/produits/${item.id}` as any)}
              activeOpacity={0.78}
            >
              {/* Image ou placeholder */}
              {imageUrl ? (
                <Image source={{ uri: imageUrl }} style={pl.img} resizeMode="cover" />
              ) : (
                <View style={pl.imgPlaceholder}>
                  <Ionicons name="cube" size={24} color={COLORS.gray} />
                </View>
              )}

              {/* Infos */}
              <View style={pl.info}>
                <View style={pl.row}>
                  <Text style={pl.nom} numberOfLines={1}>{item.nom}</Text>
                  <View style={[pl.badge, { backgroundColor: badge.color + '20' }]}>
                    <Text style={[pl.badgeText, { color: badge.color }]}>{badge.label}</Text>
                  </View>
                </View>
                <Text style={pl.code}>
                  {item.code}{item.categorie ? ` · ${item.categorie}` : ''}
                </Text>
                <View style={pl.bottomRow}>
                  <Text style={pl.prix}>{format(item.prix_vente)}</Text>
                  <Text style={[pl.stock, { color: badge.color }]}>
                    {item.stock_boite} bt · {item.stock_total_piece} pcs
                  </Text>
                </View>
                {item.date_expiration && (
                  <Text style={pl.exp}>Exp. {formatDate(item.date_expiration)}</Text>
                )}
              </View>

              {/* Actions propriétaire */}
              {isProprietaire && (
                <View style={pl.actions}>
                  <TouchableOpacity
                    style={pl.actionEdit}
                    onPress={() => history.replace(`/(app)/produits/modifier/${item.id}` as any)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="pencil" size={15} color={COLORS.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={pl.actionDel}
                    onPress={() => handleDelete(item)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              )}
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const pl = StyleSheet.create({
  container:      { flex: 1, backgroundColor: COLORS.background },
  centered:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:          { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  addBtn:         { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  card:           { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 12, marginBottom: 8, borderRadius: 12, padding: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  img:            { width: 60, height: 60, borderRadius: 10, backgroundColor: COLORS.grayLight },
  imgPlaceholder: { width: 60, height: 60, borderRadius: 10, backgroundColor: COLORS.grayLight, justifyContent: 'center', alignItems: 'center' },
  info:           { flex: 1, marginLeft: 10 },
  row:            { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nom:            { fontSize: 14, fontWeight: '700', color: COLORS.secondary, flex: 1, marginRight: 6 },
  badge:          { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  badgeText:      { fontSize: 10, fontWeight: '700' },
  code:           { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  bottomRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  prix:           { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  stock:          { fontSize: 11, fontWeight: '600' },
  exp:            { fontSize: 10, color: COLORS.warning, marginTop: 2 },
  actions:        { flexDirection: 'column', gap: 6, paddingLeft: 6 },
  actionEdit:     { width: 30, height: 30, borderRadius: 8, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  actionDel:      { width: 30, height: 30, borderRadius: 8, backgroundColor: '#fdedec', justifyContent: 'center', alignItems: 'center' },
});