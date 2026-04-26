
 
// ─────────────────────────────────────────────
// app/(app)/sorties-stock.tsx
// ─────────────────────────────────────────────
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { stockService } from '../../../src/services/stockService';
import { produitService } from '../../../src/services/produitService';
import { SortieStock, Produit } from '../../../src/types';
import { formatDate } from '../../../src/utils/formatters';
import { EmptyState } from '../../../src/components/shared/EmptyState';
import { SearchBar } from '../../../src/components/shared/SearchBar';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
 
export default function SortiesStockScreen() {
  const [sorties, setSorties] = useState<SortieStock[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ id_produit: 0, quantite: '', motif: 'perte' });
  const [searchProduit, setSearchProduit] = useState('');
  const [saving, setSaving] = useState(false);
  const history = useNavigationHistory();
 
  const load = useCallback(async () => {
    try {
      const [sRes, pRes] = await Promise.all([
        stockService.getSorties(),
        produitService.getProduits(),
      ]);
      setSorties(sRes.data);
      setProduits(pRes.data);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les données');
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
 
  useEffect(() => { load(); }, []);
 
  const filtered = search
    ? sorties.filter(s => (s.produit_nom || '').toLowerCase().includes(search.toLowerCase()))
    : sorties;
 
  const produitsFiltres = searchProduit
    ? produits.filter(p => p.nom.toLowerCase().includes(searchProduit.toLowerCase()))
    : produits.slice(0, 10);
 
  const handleSave = async () => {
    if (!form.id_produit || !form.quantite) {
      Alert.alert('Erreur', 'Sélectionnez un produit et saisissez une quantité');
      return;
    }
    setSaving(true);
    try {
      await stockService.addSortie({
        id_produit: form.id_produit,
        quantite: parseInt(form.quantite),
        motif: form.motif,
      });
      setShowModal(false);
      setForm({ id_produit: 0, quantite: '', motif: 'perte' });
      setSearchProduit('');
      load();
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur');
    } finally { setSaving(false); }
  };
 
  const MOTIFS = ['perte', 'périmé', 'casse', 'retour_client', 'ajustement', 'autre'];
 
  if (loading) return <View style={ss.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
 
  return (
    <View style={ss.container}>
      <View style={ss.header}>
        <Text style={ss.title}>Sorties de stock</Text>
        <TouchableOpacity style={ss.addBtn} onPress={() => setShowModal(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
 
      <SearchBar value={search} onChangeText={setSearch} placeholder="Rechercher par produit..." />
 
      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListEmptyComponent={<EmptyState icon="arrow-up-circle-outline" title="Aucune sortie de stock" />}
        renderItem={({ item }) => (
          <View style={ss.card}>
            <View style={ss.iconBox}>
              <Ionicons name="arrow-up-circle" size={22} color={COLORS.warning} />
            </View>
            <View style={ss.info}>
              <Text style={ss.produit}>{item.produit_nom || `Produit #${item.id_produit}`}</Text>
              <Text style={ss.motif}>{item.motif}</Text>
              <Text style={ss.date}>{formatDate(item.date_sortie)}</Text>
            </View>
            <View style={ss.qtyBox}>
              <Text style={ss.qty}>-{item.quantite}</Text>
              <Text style={ss.qtyLabel}>boîtes</Text>
            </View>
          </View>
        )}
      />
 
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={ss.modalOverlay}>
          <View style={ss.modalContent}>
            <Text style={ss.modalTitle}>Nouvelle sortie de stock</Text>
 
            <Text style={ss.label}>Produit *</Text>
            <TextInput style={ss.input} placeholder="Rechercher un produit..."
              value={searchProduit} onChangeText={setSearchProduit} />
            {form.id_produit > 0 ? (
              <View style={ss.selectedProduit}>
                <Text style={ss.selectedNom}>
                  {produits.find(p => p.id === form.id_produit)?.nom || ''}
                </Text>
                <TouchableOpacity onPress={() => setForm(f => ({ ...f, id_produit: 0 }))}>
                  <Ionicons name="close-circle" size={20} color={COLORS.gray} />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={ss.produitsList}>
                {produitsFiltres.map(p => (
                  <TouchableOpacity key={p.id} style={ss.produitItem}
                    onPress={() => { setForm(f => ({ ...f, id_produit: p.id })); setSearchProduit(p.nom); }}>
                    <Text style={ss.produitItemNom}>{p.nom}</Text>
                    <Text style={[ss.produitItemStock, { color: p.stock_boite > 0 ? COLORS.primary : COLORS.danger }]}>
                      Stock: {p.stock_boite} boîtes
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
 
            <Text style={ss.label}>Quantité (boîtes) *</Text>
            <TextInput style={ss.input} placeholder="Ex: 2"
              value={form.quantite} onChangeText={v => setForm(f => ({ ...f, quantite: v }))}
              keyboardType="number-pad" />
 
            <Text style={ss.label}>Motif</Text>
            <View style={ss.motifsList}>
              {MOTIFS.map(m => (
                <TouchableOpacity key={m}
                  style={[ss.motifChip, form.motif === m && ss.motifChipActive]}
                  onPress={() => setForm(f => ({ ...f, motif: m }))}>
                  <Text style={[ss.motifChipText, form.motif === m && { color: '#fff' }]}>
                    {m.replace(/_/g, ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
 
            <View style={ss.modalBtns}>
              <TouchableOpacity style={ss.cancelBtn} onPress={() => setShowModal(false)}>
                <Text style={{ color: COLORS.gray }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={ss.saveBtn} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff', fontWeight: '600' }}>Enregistrer</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
 
const ss = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  addBtn: { backgroundColor: COLORS.warning, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 10, padding: 12, elevation: 1 },
  iconBox: { width: 44, height: 44, borderRadius: 10, backgroundColor: '#fef9e7', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  info: { flex: 1 },
  produit: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  motif: { fontSize: 12, color: COLORS.gray, marginTop: 2, textTransform: 'capitalize' },
  date: { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  qtyBox: { alignItems: 'center' },
  qty: { fontSize: 18, fontWeight: 'bold', color: COLORS.warning },
  qtyLabel: { fontSize: 10, color: COLORS.gray },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 44, maxHeight: '85%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 16 },
  label: { fontSize: 13, color: COLORS.gray, marginBottom: 6, marginTop: 10 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 11, fontSize: 15, marginBottom: 4 },
  selectedProduit: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fef9e7', borderRadius: 8, padding: 10, marginBottom: 8 },
  selectedNom: { fontSize: 14, color: COLORS.warning, fontWeight: '600', flex: 1 },
  produitsList: { maxHeight: 140, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, marginBottom: 8, overflow: 'hidden' },
  produitItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  produitItemNom: { fontSize: 14, color: COLORS.secondary },
  produitItemStock: { fontSize: 11 },
  motifsList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  motifChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  motifChipActive: { backgroundColor: COLORS.warning, borderColor: COLORS.warning },
  motifChipText: { fontSize: 12, color: COLORS.gray, textTransform: 'capitalize' },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { flex: 1, padding: 13, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  saveBtn: { flex: 1, padding: 13, borderRadius: 8, backgroundColor: COLORS.warning, alignItems: 'center' },
});