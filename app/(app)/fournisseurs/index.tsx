// app/(app)/fournisseurs/index.tsx — Pharmy-C v4.3
// MODIFICATIONS :
//   - Ajout d'un TouchableOpacity principal sur chaque carte → redirige vers [id].tsx
//   - Le bouton "Achats" redirige vers [id]/prix.tsx (ne déclenche pas la navigation parent)
//   - Ajout de stopPropagation pour éviter le double déclenchement

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, TextInput, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { fournisseurService } from '../../../src/services/fournisseurService';
import { Fournisseur } from '../../../src/types';
import { SearchBar } from '../../../src/components/shared/SearchBar';
import { EmptyState } from '../../../src/components/shared/EmptyState';
import { COLORS } from '../../../src/constants/colors';

export default function FournisseursScreen() {
  const router = useRouter();
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [filtered, setFiltered] = useState<Fournisseur[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({
    nom: '', email: '', telephone: '', contact_nom: '',
    conditions_paiement: '', delai_livraison: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fournisseurService.getFournisseurs();
      setFournisseurs(res.data);
      setFiltered(res.data);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les fournisseurs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, []);
  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(q ? fournisseurs.filter(f => f.nom.toLowerCase().includes(q)) : fournisseurs);
  }, [search, fournisseurs]);

  const handleSave = async () => {
    if (!form.nom) { Alert.alert('Erreur', 'Le nom est requis'); return; }
    setSaving(true);
    try {
      await fournisseurService.createFournisseur({
        ...form,
        delai_livraison: form.delai_livraison ? parseInt(form.delai_livraison) : undefined,
      });
      setModal(false);
      setForm({ nom: '', email: '', telephone: '', contact_nom: '', conditions_paiement: '', delai_livraison: '' });
      load();
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur');
    } finally {
      setSaving(false);
    }
  };

  // Gestion du clic sur le bouton "Achats" – évite la propagation au parent
  const handleAchatsPress = (fournisseurId: number, e: any) => {
    e.stopPropagation();
    router.push(`/(app)/fournisseurs/${fournisseurId}/prix` as any);
  };

  if (loading) return (
    <View style={s.centered}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Fournisseurs</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => setModal(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Rechercher..." />

      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
        }
        ListEmptyComponent={
          <EmptyState icon="business-outline" title="Aucun fournisseur" />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.card}
            onPress={() => router.push(`/(app)/fournisseurs/${item.id}` as any)}
            activeOpacity={0.7}
          >
            <View style={s.iconBox}>
              <Ionicons name="business" size={22} color={COLORS.primary} />
            </View>
            <View style={s.info}>
              <Text style={s.nom}>{item.nom}</Text>
              {item.contact_nom && <Text style={s.detail}>{item.contact_nom}</Text>}
              {item.telephone && (
                <Text style={s.detail}>
                  <Ionicons name="call-outline" size={12} /> {item.telephone}
                </Text>
              )}
              {item.conditions_paiement && (
                <Text style={s.condPay}>Paiement: {item.conditions_paiement}</Text>
              )}
            </View>
            <View style={s.actionsColumn}>
              {/* Bouton ACHATS – redirige vers [id]/prix.tsx */}
              <TouchableOpacity
                style={s.achatsButton}
                onPress={(e) => handleAchatsPress(item.id, e)}
              >
                <Ionicons name="list-outline" size={14} color={COLORS.primary} />
                <Text style={s.achatsButtonText}>Achats</Text>
              </TouchableOpacity>
              <View style={[s.actifBadge, { backgroundColor: item.actif ? COLORS.primaryLight : COLORS.grayLight }]}>
                <Text style={{ fontSize: 11, color: item.actif ? COLORS.primary : COLORS.gray }}>
                  {item.actif ? 'Actif' : 'Inactif'}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Modal de création (inchangée) */}
      <Modal visible={modal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <View style={s.modalContent}>
              <Text style={s.modalTitle}>Nouveau fournisseur</Text>
              {[
                { key: 'nom', placeholder: 'Nom *' },
                { key: 'email', placeholder: 'Email', kb: 'email-address' as any },
                { key: 'telephone', placeholder: 'Téléphone', kb: 'phone-pad' as any },
                { key: 'contact_nom', placeholder: 'Nom du contact' },
                { key: 'conditions_paiement', placeholder: 'Conditions paiement (ex: 30 jours)' },
                { key: 'delai_livraison', placeholder: 'Délai livraison (jours)', kb: 'number-pad' as any },
              ].map(({ key, placeholder, kb }) => (
                <TextInput
                  key={key}
                  style={s.input}
                  placeholder={placeholder}
                  value={(form as any)[key]}
                  onChangeText={v => setForm(f => ({ ...f, [key]: v }))}
                  keyboardType={kb || 'default'}
                />
              ))}
              <View style={s.modalBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setModal(false)}>
                  <Text style={{ color: COLORS.gray }}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={saving}>
                  {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff', fontWeight: '600' }}>Créer</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 55,
    paddingBottom: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  addBtn: { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 10,
    padding: 12,
    elevation: 1,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  info: { flex: 1 },
  nom: { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  detail: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  condPay: { fontSize: 11, color: COLORS.info, marginTop: 3 },

  actionsColumn: {
    alignItems: 'flex-end',
    gap: 6,
  },
  achatsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: '#fff',
  },
  achatsButtonText: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: '500',
  },
  actifBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 50,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    marginBottom: 10,
  },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { flex: 1, padding: 13, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  saveBtn: { flex: 1, padding: 13, borderRadius: 8, backgroundColor: COLORS.primary, alignItems: 'center' },
});