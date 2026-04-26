// app/(app)/commandes/index.tsx — Pharmy-C v4.3

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useRouter }       from 'expo-router';
import { Ionicons }        from '@expo/vector-icons';
import { venteService }    from '../../../src/services/venteService';
import { Vente }           from '../../../src/types';
import { formatDateTime }  from '../../../src/utils/formatters';
import { EmptyState }      from '../../../src/components/shared/EmptyState';
import { COLORS }          from '../../../src/constants/colors';
import { useDevise }       from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function CommandesScreen() {
  const router     = useRouter();
  const history    = useNavigationHistory();
  const { format } = useDevise();

  const [commandes,  setCommandes]  = useState<Vente[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab,  setActiveTab]  = useState<'brouillon' | 'confirmee'>('brouillon');

  const load = useCallback(async () => {
    try {
      // FIX #1 : getAll() n'existe plus → getVentes()
      // FIX #2 : une seule requête par onglet
      const res  = await venteService.getVentes({ statut: activeTab });
      const data = (res as any)?.data ?? res;
      setCommandes(Array.isArray(data) ? data : []);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les commandes');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab]);

  useEffect(() => { setLoading(true); load(); }, [activeTab]);

  const totalCommandes = commandes.reduce((s, v) => s + Number(v.total ?? 0), 0);

  if (loading) return (
    <View style={cm.centered}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );

  return (
    <View style={cm.container}>

      {/* ── Header ── */}
      <View style={cm.header}>
        <Text style={cm.title}>Commandes</Text>
        <TouchableOpacity
          style={cm.addBtn}
          onPress={() => history.push('/(app)/ventes/ajouter' as any)}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ── Onglets ── */}
      <View style={cm.tabs}>
        {(['brouillon', 'confirmee'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[cm.tab, activeTab === tab && cm.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[cm.tabText, activeTab === tab && cm.tabTextActive]}>
              {tab === 'brouillon' ? 'À valider' : 'À encaisser'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Barre résumé ── */}
      {commandes.length > 0 && (
        <View style={cm.summaryBar}>
          <Text style={cm.summaryText}>
            {`${commandes.length} commande${commandes.length > 1 ? 's' : ''} · `}
            <Text style={{ color: COLORS.primary, fontWeight: '700' }}>
              {format(totalCommandes)}
            </Text>
          </Text>
        </View>
      )}

      {/* ── Liste ── */}
      <FlatList
        data={commandes}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingBottom: 20 }}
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
            icon="clipboard-outline"
            title={activeTab === 'brouillon' ? 'Aucune commande en attente' : 'Aucune commande à encaisser'}
            subtitle="Créez une nouvelle vente depuis l'icône +"
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={cm.card}
            onPress={() => history.push(`/(app)/ventes/${item.id}` as any)}
            activeOpacity={0.75}
          >
            <View style={[
              cm.indicator,
              { backgroundColor: activeTab === 'brouillon' ? COLORS.warning : COLORS.info },
            ]} />
            <View style={cm.cardContent}>
              <View style={cm.cardTop}>
                <Text style={cm.code}>{item.code}</Text>
                <Text style={cm.total}>{format(item.total)}</Text>
              </View>
              <Text style={cm.client}>{item.client_nom || 'Client anonyme'}</Text>
              <View style={cm.cardBottom}>
                <Text style={cm.date}>{formatDateTime(item.date_vente)}</Text>
                {item.reste_a_payer > 0 && (
                  <Text style={cm.reste}>{`Reste : ${format(item.reste_a_payer)}`}</Text>
                )}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.gray} style={{ paddingRight: 12 }} />
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const cm = StyleSheet.create({
  container:     { flex: 1, backgroundColor: COLORS.background },
  centered:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:         { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  addBtn:        { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  tabs:          { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  tab:           { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive:     { borderBottomWidth: 2, borderBottomColor: COLORS.primary },
  tabText:       { fontSize: 14, color: COLORS.gray, fontWeight: '500' },
  tabTextActive: { color: COLORS.primary, fontWeight: '700' },
  summaryBar:    { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: COLORS.primaryLight, borderBottomWidth: 1, borderBottomColor: '#c8f0e0' },
  summaryText:   { fontSize: 13, color: COLORS.secondary },
  card:          { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 10, overflow: 'hidden', elevation: 1, marginTop: 4 },
  indicator:     { width: 4, alignSelf: 'stretch' },
  cardContent:   { flex: 1, padding: 14 },
  cardTop:       { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  code:          { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  total:         { fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  client:        { fontSize: 13, color: COLORS.gray, marginBottom: 4 },
  cardBottom:    { flexDirection: 'row', justifyContent: 'space-between' },
  date:          { fontSize: 11, color: COLORS.gray },
  reste:         { fontSize: 12, color: COLORS.danger, fontWeight: '600' },
});