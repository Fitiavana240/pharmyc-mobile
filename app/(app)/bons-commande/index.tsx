// app/(app)/bons-commande/index.tsx — Pharmy-C v4.1

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '@/src/components/shared/EmptyState';
import { StatutBadge } from '@/src/components/shared/StatutBadge';
import { COLORS } from '@/src/constants/colors';
import { useDevise } from '@/src/context/DeviseContext';
import { bonCommandeService } from '@/src/services/bonCommandeService';
import { produitService } from '@/src/services/produitService';
import { BonCommande } from '@/src/types';
import { formatDate } from '@/src/utils/formatters';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

const STATUTS = ['Tous', 'brouillon', 'envoye', 'partiellement_recu', 'recu', 'annule'];

export default function BonsCommandeScreen() {
  const router        = useRouter();
  const history       = useNavigationHistory();
  const { format }    = useDevise();

  const [bons,         setBons]         = useState<BonCommande[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [activeStatut, setActiveStatut] = useState('Tous');
  const [suggesting,   setSuggesting]   = useState(false);
  const [nbLowStock,   setNbLowStock]   = useState(0);

  const load = useCallback(async () => {
    try {
      const [bonsRes, lowRes] = await Promise.allSettled([
        bonCommandeService.getBonsCommande(),
        produitService.getLowStock(),
      ]);
      if (bonsRes.status === 'fulfilled') {
        const data = (bonsRes.value as any)?.data ?? bonsRes.value;
        setBons(Array.isArray(data) ? data : []);
      }
      if (lowRes.status === 'fulfilled') {
        const data = (lowRes.value as any)?.data ?? lowRes.value;
        setNbLowStock(Array.isArray(data) ? data.length : 0);
      }
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les bons de commande');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, []);

  const filtered = activeStatut === 'Tous' ? bons : bons.filter(b => b.statut === activeStatut);

  // ─── Créer un brouillon depuis les produits à stock faible ───
  const handleSuggererBC = async () => {
    setSuggesting(true);
    try {
      const res   = await produitService.getLowStock();
      const prods = (res as any)?.data ?? res;

      if (!Array.isArray(prods) || prods.length === 0) {
        Alert.alert('Aucun produit', 'Tous vos produits sont au-dessus du seuil d\'alerte.');
        return;
      }

      // Naviguer vers "ajouter" en passant les produits pré-remplis
      history.push({
        pathname: '/(app)/bons-commande/ajouter',
        params: { preselectLowStock: 'true' },
      } as any);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de récupérer les stocks faibles');
    } finally {
      setSuggesting(false);
    }
  };

  if (loading) return (
    <View style={bcs.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  // Totaux de la vue filtrée
  const totalHT  = filtered.reduce((s, b) => s + Number(b.total_ht  ?? 0), 0);
  const totalTTC = filtered.reduce((s, b) => s + Number(b.total_ttc ?? 0), 0);

  return (
    <View style={bcs.container}>
      {/* ── Header ── */}
      <View style={bcs.header}>
        <Text style={bcs.title}>Bons de commande</Text>
        <TouchableOpacity
          style={bcs.addBtn}
          onPress={() => history.push('/(app)/bons-commande/ajouter' as any)}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ── Bannière stock faible ── */}
      {nbLowStock > 0 && (
        <TouchableOpacity style={bcs.lowStockBanner} onPress={handleSuggererBC} disabled={suggesting}>
          <View style={bcs.lowStockLeft}>
            <Ionicons name="warning" size={20} color="#fff" />
            <View>
              <Text style={bcs.lowStockTitle}>
                {nbLowStock} produit{nbLowStock > 1 ? 's' : ''} sous le seuil d'alerte
              </Text>
              <Text style={bcs.lowStockSub}>Toucher pour créer un bon de commande suggéré</Text>
            </View>
          </View>
          {suggesting
            ? <ActivityIndicator color="#fff" size="small" />
            : <Ionicons name="chevron-forward" size={18} color="#fff" />
          }
        </TouchableOpacity>
      )}

      {/* ── Filtres statut ── */}
      <FlatList
        horizontal data={STATUTS} keyExtractor={s => s}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[bcs.chip, activeStatut === item && bcs.chipActive]}
            onPress={() => setActiveStatut(item)}
          >
            <Text style={[bcs.chipText, activeStatut === item && bcs.chipTextActive]}>
              {item === 'Tous' ? 'Tous' : item.replace(/_/g, ' ')}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* ── Résumé totaux ── */}
      {filtered.length > 0 && (
        <View style={bcs.summaryBar}>
          <Text style={bcs.summaryText}>
            {filtered.length} bon{filtered.length > 1 ? 's' : ''} ·{' '}
            <Text style={{ color: COLORS.primary, fontWeight: '700' }}>{format(totalTTC)} TTC</Text>
          </Text>
          <Text style={bcs.summaryHT}>HT : {format(totalHT)}</Text>
        </View>
      )}

      {/* ── Liste ── */}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="document-text-outline"
            title="Aucun bon de commande"
            subtitle="Appuyez sur + pour en créer un"
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={bcs.card}
            onPress={() => history.push(`/(app)/bons-commande/${item.id}` as any)}
            activeOpacity={0.75}
          >
            <View style={bcs.cardTop}>
              <View style={bcs.codeRow}>
                <Text style={bcs.code}>{item.code}</Text>
                {/* Badge "Modifiable" sur les brouillons */}
                {item.statut === 'brouillon' && (
                  <View style={bcs.editBadge}>
                    <Ionicons name="create-outline" size={12} color={COLORS.primary} />
                    <Text style={bcs.editBadgeText}>Brouillon</Text>
                  </View>
                )}
              </View>
              <StatutBadge statut={item.statut} />
            </View>

            <Text style={bcs.fournisseur}>
              {item.fournisseur_nom || `Fournisseur #${item.id_fournisseur}`}
            </Text>

            <View style={bcs.cardBottom}>
              <View>
                <Text style={bcs.date}>{formatDate(item.date_commande)}</Text>
                {item.date_livraison_prevue && (
                  <Text style={bcs.livraison}>
                    Livraison : {formatDate(item.date_livraison_prevue)}
                  </Text>
                )}
              </View>
              <View style={bcs.amounts}>
                <Text style={bcs.totalHt}>HT : {format(item.total_ht)}</Text>
                <Text style={bcs.totalTtc}>TTC : {format(item.total_ttc)}</Text>
              </View>
            </View>

            {/* Barre de progression pour les BC en cours */}
            {item.statut === 'partiellement_recu' && (
              <View style={bcs.progressWrap}>
                <Ionicons name="time-outline" size={12} color={COLORS.warning} />
                <Text style={bcs.progressText}>Réception partielle en cours</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const bcs = StyleSheet.create({
  container:      { flex: 1, backgroundColor: COLORS.background },
  centered:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:          { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  addBtn:         { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },

  lowStockBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.warning, paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  lowStockLeft:   { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  lowStockTitle:  { fontSize: 13, fontWeight: '700', color: '#fff' },
  lowStockSub:    { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 2 },

  chip:           { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipActive:     { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText:       { fontSize: 12, color: COLORS.gray },
  chipTextActive: { color: '#fff', fontWeight: '600' },

  summaryBar:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: COLORS.primaryLight, borderBottomWidth: 1, borderBottomColor: '#c8f0e0' },
  summaryText:    { fontSize: 13, color: COLORS.secondary },
  summaryHT:      { fontSize: 12, color: COLORS.gray },

  card:           { backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 10, padding: 14, elevation: 1, marginTop: 4 },
  cardTop:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  codeRow:        { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code:           { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  editBadge:      { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: COLORS.primaryLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  editBadgeText:  { fontSize: 11, color: COLORS.primary, fontWeight: '600' },
  fournisseur:    { fontSize: 14, color: COLORS.gray, marginBottom: 8 },
  cardBottom:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  date:           { fontSize: 12, color: COLORS.gray },
  livraison:      { fontSize: 11, color: COLORS.info, marginTop: 2 },
  amounts:        { alignItems: 'flex-end' },
  totalHt:        { fontSize: 12, color: COLORS.gray },
  totalTtc:       { fontSize: 15, fontWeight: 'bold', color: COLORS.primary },
  progressWrap:   { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  progressText:   { fontSize: 11, color: COLORS.warning, fontStyle: 'italic' },
});