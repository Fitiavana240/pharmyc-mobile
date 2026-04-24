// app/(app)/historique/index.tsx — Pharmy-C v4.2
// ============================================================
// LOGIQUE RÔLE :
//   propriétaire/admin → tout l'historique + filtre par employé
//   vendeur/caissier/gestionnaire → UNIQUEMENT leurs propres actions
//                                   (géré côté backend déjà)
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput, Modal, ScrollView,
} from 'react-native';
import { Ionicons }  from '@expo/vector-icons';
import { useAuth }   from '../../../src/context/AuthContext';
import { COLORS }    from '../../../src/constants/colors';
import { ROLES }     from '../../../src/constants/roles';
import { formatDateTime } from '../../../src/utils/formatters';
import api            from '../../../src/services/api';

// Icône par type d'action
const ACTION_STYLE: Record<string, { icon: string; color: string; bg: string }> = {
  CREATE: { icon: 'add-circle',     color: '#16a34a', bg: '#f0fdf4' },
  UPDATE: { icon: 'pencil',         color: '#2563eb', bg: '#eff6ff' },
  DELETE: { icon: 'trash',          color: '#dc2626', bg: '#fef2f2' },
  LOGIN:  { icon: 'log-in-outline', color: '#d97706', bg: '#fffbeb' },
  LOGOUT: { icon: 'log-out-outline',color: '#64748b', bg: '#f1f5f9' },
};

function getActionStyle(action: string) {
  return ACTION_STYLE[action?.toUpperCase()] ??
    { icon: 'ellipse-outline', color: '#64748b', bg: '#f1f5f9' };
}

const ENTITY_LABELS: Record<string, string> = {
  vente:          'Vente',
  produit:        'Produit',
  client:         'Client',
  utilisateur:    'Utilisateur',
  pharmacie:      'Pharmacie',
  bon_commande:   'Bon de commande',
  ordonnance:     'Ordonnance',
  paiement:       'Paiement',
  entree_stock:   'Entrée stock',
  sortie_stock:   'Sortie stock',
  retour:         'Retour',
  facture:        'Facture',
};

export default function HistoriqueScreen() {
  const { user } = useAuth();
  const role     = user?.role ?? '';

  const isProprietaire = role === ROLES.PROPRIETAIRE || role === ROLES.ADMIN;
  const isEmploye      = !isProprietaire;

  const [historique,  setHistorique]  = useState<any[]>([]);
  const [employes,    setEmployes]    = useState<any[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [search,      setSearch]      = useState('');
  const [filtreAction, setFiltreAction] = useState('');
  const [filtreEntity, setFiltreEntity] = useState('');
  const [filtreEmploye,setFiltreEmploye]= useState('');
  const [selected,    setSelected]    = useState<any>(null);
  const [showModal,   setShowModal]   = useState(false);

  const load = useCallback(async () => {
    try {
      const params: any = {};
      if (filtreEntity) params.entity_type = filtreEntity;

      const [histRes, empRes] = await Promise.allSettled([
        api.get('/historique/', { params }),
        isProprietaire ? api.get('/pharmacies/employes') : Promise.resolve(null),
      ]);

      if (histRes.status === 'fulfilled') {
        const d = (histRes.value as any)?.data ?? histRes.value;
        setHistorique(Array.isArray(d) ? d : []);
      }
      if (empRes.status === 'fulfilled' && empRes.value) {
        const d = (empRes.value as any)?.data ?? empRes.value;
        setEmployes(Array.isArray(d) ? d : []);
      }
    } catch { /* silencieux */ }
    finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filtreEntity, isProprietaire]);

  useEffect(() => { load(); }, [load]);

  // Filtrage local
  const filtered = historique.filter(h => {
    if (filtreAction && h.action?.toUpperCase() !== filtreAction) return false;
    if (filtreEmploye && String(h.id_utilisateur) !== filtreEmploye) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const nom = employes.find(e => e.id === h.id_utilisateur)?.nom ?? '';
      return (
        h.entity_type?.toLowerCase().includes(q) ||
        h.action?.toLowerCase().includes(q) ||
        nom.toLowerCase().includes(q) ||
        String(h.entity_id).includes(q)
      );
    }
    return true;
  });

  // Listes de filtres disponibles
  const actions  = [...new Set(historique.map(h => h.action?.toUpperCase()).filter(Boolean))];
  const entities = [...new Set(historique.map(h => h.entity_type).filter(Boolean))];

  const getNomEmploye = (id: number | null) => {
    if (!id) return 'Système';
    const emp = employes.find(e => e.id === id);
    return emp?.nom ?? `#${id}`;
  };

  const parseJSON = (val: string | null): Record<string, any> | null => {
    if (!val) return null;
    try { return typeof val === 'string' ? JSON.parse(val) : val; } catch { return null; }
  };

  if (loading) return (
    <View style={hs.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  return (
    <View style={hs.container}>

      {/* ── Header ── */}
      <View style={hs.header}>
        <View>
          <Text style={hs.title}>Historique</Text>
          <Text style={hs.subtitle}>
            {isEmploye
              ? 'Vos actions uniquement'
              : `${filtered.length} action${filtered.length > 1 ? 's' : ''}`
            }
          </Text>
        </View>
      </View>

      {/* ── Recherche ── */}
      <View style={hs.searchWrap}>
        <Ionicons name="search-outline" size={16} color={COLORS.gray} />
        <TextInput
          style={hs.searchInput}
          placeholder="Rechercher..."
          placeholderTextColor={COLORS.gray}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={15} color={COLORS.gray} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Filtres ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>

        {/* Actions */}
        {['', ...actions].map(a => (
          <TouchableOpacity key={a || 'tous-a'}
            style={[hs.chip, filtreAction === a && hs.chipActive]}
            onPress={() => setFiltreAction(a)}>
            <Text style={[hs.chipText, filtreAction === a && hs.chipTextActive]}>
              {a || 'Toutes actions'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Filtres entités + employés (propriétaire uniquement) */}
      {isProprietaire && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>
          {['', ...entities].map(e => (
            <TouchableOpacity key={e || 'tous-e'}
              style={[hs.chip, filtreEntity === e && hs.chipActive]}
              onPress={() => setFiltreEntity(e)}>
              <Text style={[hs.chipText, filtreEntity === e && hs.chipTextActive]}>
                {e ? (ENTITY_LABELS[e] ?? e) : 'Tous types'}
              </Text>
            </TouchableOpacity>
          ))}

          {employes.length > 0 && (
            <>
              {[{id:'', nom:'Tous employés'}, ...employes].map(emp => (
                <TouchableOpacity key={String(emp.id || 'tous-emp')}
                  style={[hs.chip, filtreEmploye === String(emp.id) && hs.chipActive]}
                  onPress={() => setFiltreEmploye(String(emp.id))}>
                  <Text style={[hs.chipText, filtreEmploye === String(emp.id) && hs.chipTextActive]}>
                    {emp.nom}
                  </Text>
                </TouchableOpacity>
              ))}
            </>
          )}
        </ScrollView>
      )}

      {/* ── Liste ── */}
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
          <View style={hs.empty}>
            <Ionicons name="time-outline" size={48} color={COLORS.grayLight} />
            <Text style={hs.emptyText}>
              {isEmploye ? 'Aucune action de votre part' : 'Aucun historique'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const { icon, color, bg } = getActionStyle(item.action);
          const nomEmploye = getNomEmploye(item.id_utilisateur);
          const entityLabel = ENTITY_LABELS[item.entity_type] ?? item.entity_type;

          return (
            <TouchableOpacity
              style={hs.card}
              onPress={() => { setSelected(item); setShowModal(true); }}
              activeOpacity={0.75}
            >
              <View style={[hs.iconBox, { backgroundColor: bg }]}>
                <Ionicons name={icon as any} size={18} color={color} />
              </View>
              <View style={hs.cardContent}>
                <View style={hs.cardTop}>
                  <Text style={hs.cardAction} numberOfLines={1}>
                    <Text style={{ color }}>{item.action} </Text>
                    <Text style={hs.cardEntity}>{entityLabel}</Text>
                    {item.entity_id ? <Text style={hs.cardId}> #{item.entity_id}</Text> : null}
                  </Text>
                  <Text style={hs.cardDate}>{formatDateTime(item.date_action)}</Text>
                </View>
                {isProprietaire && (
                  <Text style={hs.cardEmploye}>
                    <Ionicons name="person-outline" size={11} color={COLORS.gray} />
                    {' '}{nomEmploye}
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* ── Modal détail ── */}
      <Modal visible={showModal} animationType="slide" transparent onRequestClose={() => setShowModal(false)}>
        <View style={hs.modalOverlay}>
          <View style={hs.modalBox}>
            <View style={hs.modalHeader}>
              <Text style={hs.modalTitle}>Détail de l'action</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>
            {selected && (
              <ScrollView>
                {/* Infos principales */}
                {[
                  { label: 'Action',    value: selected.action },
                  { label: 'Type',      value: ENTITY_LABELS[selected.entity_type] ?? selected.entity_type },
                  { label: 'ID',        value: selected.entity_id ? `#${selected.entity_id}` : '—' },
                  { label: 'Date',      value: formatDateTime(selected.date_action) },
                  { label: 'Par',       value: getNomEmploye(selected.id_utilisateur) },
                ].map(row => (
                  <View key={row.label} style={hs.detailRow}>
                    <Text style={hs.detailLabel}>{row.label}</Text>
                    <Text style={hs.detailValue}>{row.value}</Text>
                  </View>
                ))}

                {/* Avant */}
                {selected.old_value && (
                  <View style={hs.jsonBlock}>
                    <Text style={hs.jsonTitle}>Avant</Text>
                    <Text style={hs.jsonText}>
                      {JSON.stringify(parseJSON(selected.old_value) ?? selected.old_value, null, 2)}
                    </Text>
                  </View>
                )}

                {/* Après */}
                {selected.new_value && (
                  <View style={[hs.jsonBlock, { borderLeftColor: '#16a34a' }]}>
                    <Text style={[hs.jsonTitle, { color: '#16a34a' }]}>Après</Text>
                    <Text style={hs.jsonText}>
                      {JSON.stringify(parseJSON(selected.new_value) ?? selected.new_value, null, 2)}
                    </Text>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const hs = StyleSheet.create({
  container:      { flex: 1, backgroundColor: COLORS.background },
  centered:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:         { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  title:          { fontSize: 20, fontWeight: 'bold', color: COLORS.secondary },
  subtitle:       { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  searchWrap:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, gap: 8, borderWidth: 1, borderColor: COLORS.border },
  searchInput:    { flex: 1, fontSize: 14, color: COLORS.secondary },
  chip:           { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipActive:     { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText:       { fontSize: 11, color: COLORS.gray },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  empty:          { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText:      { fontSize: 14, color: COLORS.gray },
  card:           { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6, borderRadius: 10, padding: 12, elevation: 1, gap: 10 },
  iconBox:        { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  cardContent:    { flex: 1 },
  cardTop:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 3 },
  cardAction:     { fontSize: 13, fontWeight: '600', color: COLORS.secondary, flex: 1 },
  cardEntity:     { fontWeight: '600', color: COLORS.secondary },
  cardId:         { color: COLORS.gray, fontWeight: '400' },
  cardDate:       { fontSize: 10, color: COLORS.gray, flexShrink: 0, marginLeft: 6 },
  cardEmploye:    { fontSize: 11, color: COLORS.gray },
  modalOverlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox:       { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36, maxHeight: '80%' },
  modalHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle:     { fontSize: 17, fontWeight: '700', color: COLORS.secondary },
  detailRow:      { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  detailLabel:    { fontSize: 13, color: COLORS.gray, fontWeight: '600' },
  detailValue:    { fontSize: 13, color: COLORS.secondary, flex: 1, textAlign: 'right' },
  jsonBlock:      { backgroundColor: COLORS.grayLight, borderRadius: 8, padding: 12, marginTop: 12, borderLeftWidth: 3, borderLeftColor: '#dc2626' },
  jsonTitle:      { fontSize: 11, fontWeight: '700', color: '#dc2626', marginBottom: 6, textTransform: 'uppercase' },
  jsonText:       { fontSize: 11, color: COLORS.secondary, fontFamily: 'monospace' },
});