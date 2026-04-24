// app/(app)/fournisseurs/[id]/achats.tsx — Pharmy-C v4.3
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal,
  TextInput, ScrollView,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { stockService } from '../../../../src/services/stockService';
import { fournisseurService } from '../../../../src/services/fournisseurService';
import { EntreeStock, Fournisseur, Produit } from '../../../../src/types';
import { formatDate } from '../../../../src/utils/formatters';
import { useAuth } from '../../../../src/context/AuthContext';
import { useDevise } from '../../../../src/context/DeviseContext';
import { EmptyState } from '../../../../src/components/shared/EmptyState';
import { COLORS } from '../../../../src/constants/colors';
import { ROLES } from '../../../../src/constants/roles';
import { prixFournisseurService } from '@/src/services/prixFournisseurService';
import { produitService } from '@/src/services/produitService';
import { SearchBar } from '@/src/components/shared/SearchBar';
//import { useBackNavigation } from '../../../../src/hooks/useBackNavigation';

interface PrixItem {
  id: number;
  id_produit: number;
  produit_nom: string;
  prix_ht: number;
  prix_min_ht?: number;
  prix_max_ht?: number;
  nb_commandes: number;
  derniere_commande?: string;
}

export default function PrixFournisseurScreen() {
  const router = useRouter();
  //const { goBack } = useBackNavigation('/(app)/fournisseurs');
  const { id } = useLocalSearchParams<{ id: string }>();
  const fournisseurId = id ? parseInt(id, 10) : 0;
  const { user } = useAuth();
  const { format } = useDevise();

  const [fournisseur, setFournisseur] = useState<Fournisseur | null>(null);
  const [prixList, setPrixList] = useState<PrixItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPrix, setEditingPrix] = useState<PrixItem | null>(null);
  const [nouveauPrix, setNouveauPrix] = useState('');
  const [saving, setSaving] = useState(false);

  // État pour l'ajout d'un nouveau produit
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [searchProduit, setSearchProduit] = useState('');
  const [produitsDisponibles, setProduitsDisponibles] = useState<Produit[]>([]);
  const [selectedProduit, setSelectedProduit] = useState<Produit | null>(null);
  const [prixInitial, setPrixInitial] = useState('');

  const canEdit = user?.role === 'proprietaire' || user?.role === 'gestionnaire_stock';

  // PrixFournisseurScreen.tsx (extrait des fonctions critiques)

const load = useCallback(async () => {
  if (!fournisseurId) return;
  setLoading(true);
  try {
    console.log('🔄 Chargement fournisseur', fournisseurId);

    // Appels aux services : on récupère directement les données via .data
    const fournisseurData = (await fournisseurService.getFournisseur(fournisseurId)).data;
    const prixResponse = (await prixFournisseurService.getByFournisseur(fournisseurId)).data;

    if (!fournisseurData) {
      Alert.alert('Erreur', 'Fournisseur introuvable');
      router.back();
      return;
    }

    setFournisseur(fournisseurData);

    // Supposons que le backend renvoie un objet avec une propriété "produits"
    setPrixList(prixResponse?.produits ?? []);
  } catch (error: any) {
    console.error('❌ Erreur chargement', error);
    if (error?.response?.status === 404) {
      Alert.alert('Erreur', `Fournisseur ${fournisseurId} non trouvé ou inaccessible`);
    } else {
      Alert.alert('Erreur', 'Impossible de charger les données');
    }
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
}, [fournisseurId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleEditPrix = (item: PrixItem) => {
    setEditingPrix(item);
    setNouveauPrix(String(item.prix_ht));
    setModalVisible(true);
  };

  const handleSavePrix = async () => {
    if (!editingPrix) return;
    const prix = parseFloat(nouveauPrix);
    if (isNaN(prix) || prix <= 0) {
      Alert.alert('Erreur', 'Le prix doit être un nombre positif');
      return;
    }
    setSaving(true);
    try {
      await prixFournisseurService.upsert({
        id_produit: editingPrix.id_produit,
        id_fournisseur: fournisseurId,
        prix_ht: prix,
      });
      // Mise à jour locale
      setPrixList(prev =>
        prev.map(p =>
          p.id_produit === editingPrix.id_produit
            ? { ...p, prix_ht: prix }
            : p
        )
      );
      setModalVisible(false);
      Alert.alert('Succès', 'Prix mis à jour');
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Échec de la mise à jour');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: PrixItem) => {
    Alert.alert(
      'Supprimer cette relation',
      `Voulez-vous vraiment supprimer le prix de ${item.produit_nom} chez ce fournisseur ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await prixFournisseurService.delete(item.id_produit, fournisseurId);
              setPrixList(prev => prev.filter(p => p.id_produit !== item.id_produit));
              Alert.alert('Supprimé', 'Prix supprimé');
            } catch (e: any) {
              Alert.alert('Erreur', e.response?.data?.detail || 'Échec de la suppression');
            }
          },
        },
      ]
    );
  };

  // Charger les produits pour l'ajout
  const handleOpenAddModal = async () => {
    try {
      const res = await produitService.getProduits();
      const produits = (res as any)?.data ?? res;
      // Exclure ceux déjà dans la liste
      const idsExistants = prixList.map(p => p.id_produit);
      setProduitsDisponibles(
        Array.isArray(produits)
          ? produits.filter(p => !idsExistants.includes(p.id))
          : []
      );
      setSearchProduit('');
      setSelectedProduit(null);
      setPrixInitial('');
      setAddModalVisible(true);
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de charger les produits');
    }
  };

  const handleAddProduit = async () => {
    if (!selectedProduit) {
      Alert.alert('Erreur', 'Sélectionnez un produit');
      return;
    }
    const prix = parseFloat(prixInitial);
    if (isNaN(prix) || prix <= 0) {
      Alert.alert('Erreur', 'Le prix doit être un nombre positif');
      return;
    }
    setSaving(true);
    try {
      await prixFournisseurService.upsert({
        id_produit: selectedProduit.id,
        id_fournisseur: fournisseurId,
        prix_ht: prix,
      });
      // Recharger la liste
      await load();
      setAddModalVisible(false);
      Alert.alert('Succès', 'Produit ajouté avec succès');
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Échec de l\'ajout');
    } finally {
      setSaving(false);
    }
  };

  const filtresProduits = searchProduit
    ? produitsDisponibles.filter(p =>
        p.nom.toLowerCase().includes(searchProduit.toLowerCase()) ||
        p.code.toLowerCase().includes(searchProduit.toLowerCase())
      )
    : produitsDisponibles;

  if (loading) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!fournisseur) {
    return (
      <View style={s.centered}>
        <Text>Fournisseur introuvable</Text>
      </View>
    );
  }

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={s.headerTitleContainer}>
          <Text style={s.title}>Prix d'achat</Text>
          <Text style={s.subtitle}>{fournisseur.nom}</Text>
        </View>
        {canEdit && (
          <TouchableOpacity style={s.addBtn} onPress={handleOpenAddModal}>
            <Ionicons name="add" size={22} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={prixList}
        keyExtractor={item => item.id_produit.toString()}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="pricetag-outline"
            title="Aucun prix enregistré"
            subtitle="Ajoutez un produit avec son prix d'achat."
          />
        }
        renderItem={({ item }) => (
          <View style={s.card}>
            <View style={s.cardHeader}>
              <Text style={s.produitNom} numberOfLines={1}>
                {item.produit_nom}
              </Text>
              {item.nb_commandes > 0 && (
                <View style={s.commandesBadge}>
                  <Text style={s.commandesBadgeText}>{item.nb_commandes} commande(s)</Text>
                </View>
              )}
            </View>

            <View style={s.prixRow}>
              <View style={s.prixPrincipal}>
                <Text style={s.prixLabel}>Prix actuel</Text>
                <Text style={s.prixValue}>{format(item.prix_ht)}</Text>
              </View>
              {item.prix_min_ht && item.prix_max_ht && (
                <View style={s.prixHistorique}>
                  <Text style={s.historiqueLabel}>
                    Min : {format(item.prix_min_ht)} / Max : {format(item.prix_max_ht)}
                  </Text>
                </View>
              )}
              {item.derniere_commande && (
                <Text style={s.derniereCommande}>
                  Dernier achat : {formatDate(item.derniere_commande)}
                </Text>
              )}
            </View>

            {canEdit && (
              <View style={s.actions}>
                <TouchableOpacity style={s.actionBtn} onPress={() => handleEditPrix(item)}>
                  <Ionicons name="pencil" size={16} color={COLORS.info} />
                  <Text style={s.actionText}>Modifier prix</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.actionBtn} onPress={() => handleDelete(item)}>
                  <Ionicons name="trash" size={16} color={COLORS.danger} />
                  <Text style={[s.actionText, { color: COLORS.danger }]}>Supprimer</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      />

      {/* Modal de modification du prix */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>Modifier le prix d'achat</Text>
            {editingPrix && (
              <>
                <Text style={s.modalSubtitle}>{editingPrix.produit_nom}</Text>
                <Text style={s.modalLabel}>Nouveau prix unitaire HT (par boîte)</Text>
                <TextInput
                  style={s.input}
                  value={nouveauPrix}
                  onChangeText={setNouveauPrix}
                  keyboardType="decimal-pad"
                  placeholder="Ex: 2500"
                />
                <View style={s.modalButtons}>
                  <TouchableOpacity
                    style={[s.modalBtn, s.cancelBtn]}
                    onPress={() => setModalVisible(false)}
                  >
                    <Text style={{ color: COLORS.gray }}>Annuler</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.modalBtn, s.saveBtn]}
                    onPress={handleSavePrix}
                    disabled={saving}
                  >
                    {saving ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: '600' }}>Enregistrer</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Modal d'ajout de produit */}
      <Modal visible={addModalVisible} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.modalContent, { width: '90%', maxHeight: '80%' }]}>
            <Text style={s.modalTitle}>Ajouter un produit</Text>
            <View style={{ marginBottom: 8 }}>
            <SearchBar
              value={searchProduit}
              onChangeText={setSearchProduit}
              placeholder="Rechercher un produit..."
            />
          </View>
            <FlatList
              data={filtresProduits}
              keyExtractor={item => item.id.toString()}
              style={{ maxHeight: 200 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    s.produitItem,
                    selectedProduit?.id === item.id && s.produitItemSelected,
                  ]}
                  onPress={() => setSelectedProduit(item)}
                >
                  <Text style={s.produitItemNom}>{item.nom}</Text>
                  <Text style={s.produitItemCode}>{item.code}</Text>
                </TouchableOpacity>
              )}
            />
            {selectedProduit && (
              <>
                <Text style={s.modalLabel}>Prix d'achat unitaire HT (par boîte)</Text>
                <TextInput
                  style={s.input}
                  value={prixInitial}
                  onChangeText={setPrixInitial}
                  keyboardType="decimal-pad"
                  placeholder="Ex: 2500"
                />
              </>
            )}
            <View style={s.modalButtons}>
              <TouchableOpacity
                style={[s.modalBtn, s.cancelBtn]}
                onPress={() => setAddModalVisible(false)}
              >
                <Text style={{ color: COLORS.gray }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalBtn, s.saveBtn]}
                onPress={handleAddProduit}
                disabled={saving || !selectedProduit || !prixInitial}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={{ color: '#fff', fontWeight: '600' }}>Ajouter</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 55,
    paddingBottom: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitleContainer: { flex: 1, marginLeft: 12 },
  title: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary },
  subtitle: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  addBtn: { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },

  card: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 10,
    padding: 12,
    elevation: 1,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  produitNom: { fontSize: 14, fontWeight: '600', color: COLORS.secondary, flex: 1 },
  commandesBadge: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  commandesBadgeText: { fontSize: 10, color: COLORS.primary, fontWeight: '600' },

  prixRow: { marginBottom: 8 },
  prixPrincipal: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 },
  prixLabel: { fontSize: 11, color: COLORS.gray },
  prixValue: { fontSize: 18, fontWeight: 'bold', color: COLORS.primary },
  prixHistorique: { marginTop: 2 },
  historiqueLabel: { fontSize: 11, color: COLORS.gray },
  derniereCommande: { fontSize: 10, color: COLORS.gray, marginTop: 2 },

  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.grayLight,
    paddingTop: 8,
  },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 4 },
  actionText: { fontSize: 12, color: COLORS.info },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#fff', borderRadius: 16, padding: 20, width: '85%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 8 },
  modalSubtitle: { fontSize: 13, color: COLORS.gray, marginBottom: 16 },
  modalLabel: { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: COLORS.secondary,
    marginBottom: 20,
  },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  modalBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtn: { borderWidth: 1, borderColor: COLORS.border },
  saveBtn: { backgroundColor: COLORS.primary },

  produitItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  produitItemSelected: { backgroundColor: COLORS.primaryLight },
  produitItemNom: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  produitItemCode: { fontSize: 12, color: COLORS.gray },
});


