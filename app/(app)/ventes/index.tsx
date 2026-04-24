// app/(app)/ventes/index.tsx — Pharmy-C v4.2
// ============================================================
// LOGIQUE RÔLE :
//   vendeur  → titre "Mes ventes", voit uniquement ses ventes
//              (filtrées côté backend par id_utilisateur)
//   caissier → titre "À encaisser", filtre confirmée/payée par défaut
//   autres   → tout
// StatutBadge compact dans chaque ligne
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput,
} from 'react-native';
import { useRouter }   from 'expo-router';
import { Ionicons }    from '@expo/vector-icons';
import { venteService }  from '../../../src/services/venteService';
import { StatutBadge }   from '../../../src/components/shared/StatutBadge';
import { useDevise }     from '../../../src/context/DeviseContext';
import { useAuth }       from '../../../src/context/AuthContext';
import { COLORS }        from '../../../src/constants/colors';
import { ROLES }         from '../../../src/constants/roles';
import { EmptyState }    from '../../../src/components/shared/EmptyState';
import { formatDateTime} from '../../../src/utils/formatters';
import { Vente }         from '../../../src/types';
import { useBackNavigation } from '@/src/hooks/useBackNavigation';
//import { useBackNavigation } from '@/src/hooks/useBackNavigation';
 
// Filtres visibles selon le rôle
function getStatuts(role: string) {
  if (role === ROLES.CAISSIER) return [
    { key: 'confirmee', label: 'À encaisser' },
    { key: 'payee',     label: 'Payées'      },
  ];
  return [
    { key: 'tous',      label: 'Toutes'     },
    { key: 'brouillon', label: 'Brouillons' },
    { key: 'confirmee', label: 'Confirmées' },
    { key: 'payee',     label: 'Payées'     },
    { key: 'annulee',   label: 'Annulées'   },
  ];
}
 
function getTitre(role: string): string {
  if (role === ROLES.VENDEUR)  return 'Mes ventes';
  if (role === ROLES.CAISSIER) return 'À encaisser';
  return 'Ventes';
}
 
function getEmptyMessage(role: string, search: string): string {
  if (search)                  return `Aucun résultat pour "${search}"`;
  if (role === ROLES.VENDEUR)  return 'Vous n\'avez pas encore de vente';
  if (role === ROLES.CAISSIER) return 'Aucune vente à encaisser';
  return 'Aucune vente — touchez + pour créer';
}
 

export default function VentesScreen() {
  const router      = useRouter();
  const { format }  = useDevise();
  const { user }    = useAuth();
  const role        = user?.role ?? '';
  //const { goBack } = useBackNavigation('/(app)/dashboard');
  //const { goBack }    = useBackNavigation('/(app)/ventes');
 
  const [ventes,     setVentes]     = useState<Vente[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search,     setSearch]     = useState('');
  // Caissier : filtré sur "confirmee" par défaut
  const [statut, setStatut] = useState(
    role === ROLES.CAISSIER ? 'confirmee' : 'tous'
  );
 
  const canCreate = role !== ROLES.CAISSIER;
  const statuts   = getStatuts(role);
 
  const load = useCallback(async () => {
    try {
      const params: any = {};
      if (statut !== 'tous') params.statut = statut;
      const res  = await venteService.getVentes(params);
      const data = (res as any)?.data ?? res;
      setVentes(Array.isArray(data) ? data : []);
    } catch {
      setVentes([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statut]);
 
  useEffect(() => { load(); }, [load]);
 
  // Filtrage local
  const filtered = ventes.filter(v => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      v.code?.toLowerCase().includes(q) ||
      v.client_nom?.toLowerCase().includes(q) ||
      String(v.total).includes(q)
    );
  });
 
  if (loading) return (
    <View style={vs.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );
 
  return (
    <View style={vs.container}>
 
      {/* ── Titre + Barre recherche + bouton ajouter ── */}
      <View style={vs.topBar}>
        <Text style={vs.titre}>{getTitre(role)}</Text>
        {role === ROLES.VENDEUR && (
          <View style={vs.roleBadge}>
            <Text style={vs.roleBadgeText}>Mes ventes uniquement</Text>
          </View>
        )}
      </View>
 
      <View style={vs.searchBar}>
        <View style={vs.searchInput}>
          <Ionicons name="search-outline" size={18} color={COLORS.gray} />
          <TextInput
            style={vs.searchText}
            placeholder="Rechercher..."
            placeholderTextColor={COLORS.gray}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color={COLORS.gray} />
            </TouchableOpacity>
          )}
        </View>
        {canCreate && (
          <TouchableOpacity
            style={vs.addBtn}
            onPress={() => router.push('/(app)/ventes/ajouter' as any)}
          >
            <Ionicons name="add" size={22} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
 
      {/* ── Filtres statuts ── */}
      <FlatList
        horizontal data={statuts} keyExtractor={s => s.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[vs.chip, statut === item.key && vs.chipActive]}
            onPress={() => setStatut(item.key)}
          >
            <Text style={[vs.chipText, statut === item.key && vs.chipTextActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        )}
      />
 
      {/* ── Compteur ── */}
      {filtered.length > 0 && (
        <Text style={vs.compteur}>
          {filtered.length} vente{filtered.length > 1 ? 's' : ''}
          {role === ROLES.VENDEUR ? ' (les miennes)' : ''}
        </Text>
      )}
 
      {/* ── Liste ventes ── */}
      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="cart-outline"
            title="Aucune vente"
            subtitle={getEmptyMessage(role, search)}
          />
        }
        renderItem={({ item }) => (
          <VenteRow vente={item} format={format} role={role} router={router} />
        )}
      />
    </View>
  );
}
 
// ─── Ligne vente ─────────────────────────────────────────────
function VenteRow({ vente, format, role, router }: {
  vente:  Vente;
  format: (n: any) => string;
  role:   string;
  router: any;
}) {
  const restePositif = (vente.reste_a_payer ?? 0) > 0 && vente.statut !== 'annulee';
 
  return (
    <TouchableOpacity
      style={vs.card}
      onPress={() => router.push(`/(app)/ventes/${vente.id}` as any)}
      activeOpacity={0.75}
    >
      {/* Ligne 1 : code + montant */}
      <View style={vs.row1}>
        <Text style={vs.code}>{vente.code}</Text>
        <Text style={vs.montant}>{format(vente.total)}</Text>
      </View>
 
      {/* Ligne 2 : client + date */}
      <View style={vs.row2}>
        <Text style={vs.client} numberOfLines={1}>
          {vente.client_nom ?? 'Client anonyme'}
        </Text>
        <Text style={vs.date}>{formatDateTime(vente.date_vente)}</Text>
      </View>
 
      {/* Ligne 3 : badge statut + reste à payer */}
      <View style={vs.row3}>
        <StatutBadge statut={vente.statut} size="small" />
        {restePositif && (
          <View style={vs.restePill}>
            <Ionicons name="time-outline" size={10} color={COLORS.warning} />
            <Text style={vs.resteText}>Reste {format(vente.reste_a_payer)}</Text>
          </View>
        )}
        {/* Pour le caissier : bouton rapide encaisser */}
        {role === ROLES.CAISSIER && vente.statut === 'confirmee' && (
          <TouchableOpacity
            style={vs.encaisserBtn}
            onPress={() => router.push(`/(app)/ventes/${vente.id}` as any)}
          >
            <Text style={vs.encaisserText}>Encaisser</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}
 
const vs = StyleSheet.create({
  container:      { flex: 1, backgroundColor: COLORS.background },
  centered:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
 
  topBar:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 10 },
  titre:          { fontSize: 20, fontWeight: 'bold', color: COLORS.secondary },
  roleBadge:      { backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  roleBadgeText:  { fontSize: 11, color: COLORS.primary, fontWeight: '600' },
 
  searchBar:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 4, gap: 10 },
  searchInput:    { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, gap: 8, borderWidth: 1, borderColor: COLORS.border },
  searchText:     { flex: 1, fontSize: 14, color: COLORS.secondary },
  addBtn:         { backgroundColor: COLORS.primary, width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
 
  chip:           { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipActive:     { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText:       { fontSize: 12, color: COLORS.gray },
  chipTextActive: { color: '#fff', fontWeight: '600' },
 
  compteur:       { fontSize: 12, color: COLORS.gray, marginHorizontal: 16, marginBottom: 4 },
 
  card:           { backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 12, padding: 14, elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  row1:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  row2:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  row3:           { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
 
  code:           { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  montant:        { fontSize: 15, fontWeight: 'bold', color: COLORS.primary },
  client:         { fontSize: 13, color: COLORS.gray, flex: 1 },
  date:           { fontSize: 11, color: COLORS.gray },
 
  restePill:      { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#fef3e2', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  resteText:      { fontSize: 10, color: COLORS.warning, fontWeight: '600' },
 
  encaisserBtn:   { marginLeft: 'auto', backgroundColor: COLORS.primary, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  encaisserText:  { fontSize: 11, color: '#fff', fontWeight: '700' },
});
 
 