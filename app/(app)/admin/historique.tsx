import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput,
  Modal, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminService } from '../../../src/services/adminService';
import { formatDateTime } from '../../../src/utils/formatters';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function AdminHistoriqueScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const [historique, setHistorique] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filters, setFilters] = useState({ entity_type: '', action: '', search: '' });
  const [selected, setSelected] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [types, setTypes] = useState<string[]>([]);

  const load = async () => {
    try {
      const [histRes, typesRes] = await Promise.all([
        adminService.getHistorique(filters),
        adminService.getHistoriqueTypes(),
      ]);
      const histData = (histRes as any)?.data?.items ?? (histRes as any)?.data ?? [];
      setHistorique(Array.isArray(histData) ? histData : []);
      const typesData = (typesRes as any)?.data?.types ?? [];
      setTypes(Array.isArray(typesData) ? typesData : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, [filters]);

  const actions = [...new Set(historique.map(h => h.action).filter(Boolean))];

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
        <Text style={styles.title}>Historique global</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Filtres */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
        <TextInput
          style={styles.filterInput}
          placeholder="Rechercher..."
          value={filters.search}
          onChangeText={text => setFilters(f => ({ ...f, search: text }))}
        />
        <TouchableOpacity style={styles.filterChip} onPress={() => setFilters(f => ({ ...f, entity_type: '' }))}>
          <Text style={[styles.filterChipText, !filters.entity_type && styles.activeFilter]}>Tous types</Text>
        </TouchableOpacity>
        {types.map(t => (
          <TouchableOpacity key={t} style={styles.filterChip} onPress={() => setFilters(f => ({ ...f, entity_type: t }))}>
            <Text style={[styles.filterChipText, filters.entity_type === t && styles.activeFilter]}>{t}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={styles.filterChip} onPress={() => setFilters(f => ({ ...f, action: '' }))}>
          <Text style={[styles.filterChipText, !filters.action && styles.activeFilter]}>Toutes actions</Text>
        </TouchableOpacity>
        {actions.map(a => (
          <TouchableOpacity key={a} style={styles.filterChip} onPress={() => setFilters(f => ({ ...f, action: a }))}>
            <Text style={[styles.filterChipText, filters.action === a && styles.activeFilter]}>{a}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={historique}
        keyExtractor={item => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => { setSelected(item); setShowModal(true); }}>
            <View style={styles.cardHeader}>
              <Text style={styles.entity}>{item.entity_type}</Text>
              <Text style={styles.action}>{item.action}</Text>
            </View>
            <Text style={styles.user}>Par : {item.utilisateur_nom || 'Système'}</Text>
            <Text style={styles.pharmacie}>Pharmacie : {item.pharmacie_nom || '—'}</Text>
            <Text style={styles.date}>{formatDateTime(item.date_action)}</Text>
          </TouchableOpacity>
        )}
      />

      {/* Modal détail */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Détail de l'action</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>
            {selected && (
              <ScrollView>
                <Text style={styles.modalLabel}>Action : {selected.action}</Text>
                <Text style={styles.modalLabel}>Type : {selected.entity_type}</Text>
                <Text style={styles.modalLabel}>ID : {selected.entity_id}</Text>
                <Text style={styles.modalLabel}>Date : {formatDateTime(selected.date_action)}</Text>
                <Text style={styles.modalLabel}>Par : {selected.utilisateur_nom || 'Système'}</Text>
                <Text style={styles.modalLabel}>Pharmacie : {selected.pharmacie_nom || '—'}</Text>
                {selected.old_value && (
                  <View style={styles.jsonBlock}>
                    <Text style={styles.jsonTitle}>Avant</Text>
                    <Text style={styles.jsonText}>{JSON.stringify(JSON.parse(selected.old_value || '{}'), null, 2)}</Text>
                  </View>
                )}
                {selected.new_value && (
                  <View style={[styles.jsonBlock, { borderLeftColor: '#16a34a' }]}>
                    <Text style={[styles.jsonTitle, { color: '#16a34a' }]}>Après</Text>
                    <Text style={styles.jsonText}>{JSON.stringify(JSON.parse(selected.new_value || '{}'), null, 2)}</Text>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.secondary, textAlign: 'center' },
  filtersRow: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, alignItems: 'center' },
  filterInput: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, minWidth: 150 },
  filterChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  filterChipText: { fontSize: 12, color: COLORS.gray },
  activeFilter: { color: COLORS.primary, fontWeight: '600' },
  card: { backgroundColor: '#fff', marginHorizontal: 12, marginBottom: 6, borderRadius: 8, padding: 12, elevation: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  entity: { fontSize: 13, fontWeight: '600', color: COLORS.secondary },
  action: { fontSize: 12, color: COLORS.primary },
  user: { fontSize: 12, color: COLORS.gray },
  pharmacie: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  date: { fontSize: 11, color: COLORS.gray, marginTop: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 20, width: '90%', maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary },
  modalLabel: { fontSize: 13, marginVertical: 4, color: COLORS.gray },
  jsonBlock: { backgroundColor: '#f1f5f9', borderRadius: 8, padding: 10, marginTop: 10, borderLeftWidth: 3, borderLeftColor: '#dc2626' },
  jsonTitle: { fontSize: 11, fontWeight: '700', color: '#dc2626', marginBottom: 4 },
  jsonText: { fontSize: 11, fontFamily: 'monospace', color: COLORS.secondary },
});