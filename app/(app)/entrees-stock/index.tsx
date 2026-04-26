// app/(app)/entrees-stock/index.tsx — Pharmy-C v4.3
// ============================================================
// Écran liste des entrées de stock avec navigation vers l'ajout
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { stockService }      from '../../../src/services/stockService';
import { produitService }    from '../../../src/services/produitService';
import { EntreeStock, Produit } from '../../../src/types';
import { formatDate }        from '../../../src/utils/formatters';
import { useDevise }         from '../../../src/context/DeviseContext';
import { EmptyState }        from '../../../src/components/shared/EmptyState';
import { SearchBar }         from '../../../src/components/shared/SearchBar';
import { COLORS }            from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

const TYPE_ENTREES = [
  { value: 'achat',              label: 'Achat'         },
  { value: 'retour_fournisseur', label: 'Retour fourn.' },
  { value: 'ajustement',        label: 'Ajustement'    },
  { value: 'autre',             label: 'Autre'         },
];

export default function EntreesStockScreen() {
  const router     = useRouter();
  const history    = useNavigationHistory();
  const { format } = useDevise();

  const [entrees,    setEntrees]    = useState<EntreeStock[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search,     setSearch]     = useState('');

  const load = useCallback(async () => {
    try {
      const eRes = await stockService.getEntrees();
      const eData = (eRes as any)?.data ?? eRes;
      setEntrees(Array.isArray(eData) ? eData : []);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les données');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = search
    ? entrees.filter(e =>
        (e.produit_nom || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.fournisseur || '').toLowerCase().includes(search.toLowerCase())
      )
    : entrees;

  if (loading) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={s.container}>

      {/* Header avec bouton + qui navigue vers ajouter.tsx */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={s.title}>Entrées de stock</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => history.push('/(app)/entrees-stock/ajouter')}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Rechercher par produit ou fournisseur..."
      />

      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingVertical: 8 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="arrow-down-circle-outline"
            title="Aucune entrée de stock"
            subtitle="Utilisez + pour enregistrer une entrée"
          />
        }
        renderItem={({ item }) => {
          const montant = (item as any).montant_achat;
          const hasPrix = montant && parseFloat(montant) > 0;
          return (
            <View style={s.card}>
              <View style={s.iconBox}>
                <Ionicons name="arrow-down-circle" size={22} color={COLORS.primary} />
              </View>
              <View style={s.info}>
                <Text style={s.produitNom} numberOfLines={1}>
                  {item.produit_nom || `Produit #${item.id_produit}`}
                </Text>
                <Text style={s.detail}>
                  {TYPE_ENTREES.find(t => t.value === item.type_entree)?.label || item.type_entree}
                  {item.fournisseur ? ` · ${item.fournisseur}` : ''}
                </Text>
                <Text style={s.date}>{formatDate(item.date_entree)}</Text>
              </View>
              <View style={s.qtyBox}>
                <Text style={s.qty}>+{item.quantite}</Text>
                <Text style={s.qtyLabel}>boîtes</Text>
                {hasPrix && (
                  <Text style={s.montant}>{format(montant)}</Text>
                )}
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container:  { flex: 1, backgroundColor: COLORS.background },
  centered:   { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:      { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  addBtn:     { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },

  card:       { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 12, marginBottom: 8, borderRadius: 10, padding: 12, elevation: 1 },
  iconBox:    { width: 44, height: 44, borderRadius: 10, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  info:       { flex: 1 },
  produitNom: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  detail:     { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  date:       { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  qtyBox:     { alignItems: 'flex-end', minWidth: 60 },
  qty:        { fontSize: 18, fontWeight: 'bold', color: COLORS.primary },
  qtyLabel:   { fontSize: 10, color: COLORS.gray },
  montant:    { fontSize: 11, color: COLORS.primary, fontWeight: '600', marginTop: 2 },
});