// app/(app)/fournisseurs/[id].tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Modal, TextInput, RefreshControl,
  FlatList,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { fournisseurService } from '../../../src/services/fournisseurService';
import { bonCommandeService } from '../../../src/services/bonCommandeService';
import { prixFournisseurService } from '../../../src/services/prixFournisseurService';
import { financeService } from '../../../src/services/financeService';
import { useAuth } from '../../../src/context/AuthContext';
import { useDevise } from '../../../src/context/DeviseContext';
import { formatDate } from '../../../src/utils/formatters';
import { COLORS } from '../../../src/constants/colors';
import { ROLES } from '../../../src/constants/roles';
import { BonCommande, Fournisseur, PrixFournisseurItem } from '@/src/types';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';

type TabType = 'infos' | 'bons' | 'produits';

export default function FournisseurDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fournisseurId = parseInt(id, 10);
  const router = useRouter();
  const history = useNavigationHistory();
  const { user } = useAuth();
  const { format } = useDevise();

  const [fournisseur, setFournisseur] = useState<Fournisseur | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('infos');

  // État pour les bons de commande
  const [bons, setBons] = useState<BonCommande[]>([]);
  const [loadingBons, setLoadingBons] = useState(false);

  // État pour les produits (prix)
  const [produits, setProduits] = useState<PrixFournisseurItem[]>([]);
  const [loadingProduits, setLoadingProduits] = useState(false);

  // Modal d'édition du fournisseur
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Fournisseur>>({});
  const [saving, setSaving] = useState(false);

  const canEdit = user?.role === ROLES.PROPRIETAIRE || user?.role === ROLES.GESTIONNAIRE_STOCK;

  // Chargement des données principales
  const loadFournisseur = useCallback(async () => {
    if (!fournisseurId) return;
    try {
      const res = await fournisseurService.getFournisseur(fournisseurId);
      setFournisseur(res.data);
      setEditForm(res.data);
    } catch (error: any) {
      if (error?.response?.status === 404) {
        Alert.alert('Erreur', 'Fournisseur introuvable');
        history.goBack();
      } else {
        Alert.alert('Erreur', 'Impossible de charger le fournisseur');
      }
    }
  }, [fournisseurId]);

  const loadBons = useCallback(async () => {
    if (!fournisseurId) return;
    setLoadingBons(true);
    try {
      const res = await bonCommandeService.getBonsCommande({ id_fournisseur: fournisseurId, limit: 50 });
      setBons(res.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingBons(false);
    }
  }, [fournisseurId]);

  const loadProduits = useCallback(async () => {
    if (!fournisseurId) return;
    setLoadingProduits(true);
    try {
      const res = await prixFournisseurService.getByFournisseur(fournisseurId);
      // Le backend retourne { fournisseur_id, fournisseur_nom, nb_produits, produits: [...] }
      setProduits(res.data?.produits ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingProduits(false);
    }
  }, [fournisseurId]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadFournisseur(), loadBons(), loadProduits()]);
    setLoading(false);
    setRefreshing(false);
  }, [loadFournisseur, loadBons, loadProduits]);

  useEffect(() => {
    loadAll();
  }, []);

  // Mise à jour du fournisseur
  const handleUpdateFournisseur = async () => {
    if (!editForm.nom) {
      Alert.alert('Erreur', 'Le nom est requis');
      return;
    }
    setSaving(true);
    try {
      await fournisseurService.updateFournisseur(fournisseurId, editForm);
      await loadFournisseur();
      setEditModalVisible(false);
      Alert.alert('Succès', 'Fournisseur mis à jour');
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Échec de la mise à jour');
    } finally {
      setSaving(false);
    }
  };

  // Actions sur les bons de commande
  const handleEnvoyerBC = async (bcId: number) => {
    Alert.alert('Envoyer', 'Marquer ce bon comme envoyé ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Envoyer',
        onPress: async () => {
          try {
            await bonCommandeService.envoyerBC(bcId);
            loadBons();
            Alert.alert('Succès', 'Bon marqué comme envoyé');
          } catch (error: any) {
            Alert.alert('Erreur', error.response?.data?.detail);
          }
        },
      },
    ]);
  };

  const handleAnnulerBC = async (bcId: number) => {
    Alert.alert('Annuler', 'Annuler ce bon de commande ?', [
      { text: 'Non', style: 'cancel' },
      {
        text: 'Oui',
        style: 'destructive',
        onPress: async () => {
          try {
            await bonCommandeService.annulerBC(bcId);
            loadBons();
            Alert.alert('Succès', 'Bon annulé');
          } catch (error: any) {
            Alert.alert('Erreur', error.response?.data?.detail);
          }
        },
      },
    ]);
  };

  const handleReceptionnerBC = (bcId: number) => {
    history.push(`/(app)/bons-commande/${bcId}/reception` as any);
  };

  // Rendu des onglets
  const renderInfos = () => {
    if (!fournisseur) return null;
    return (
      <ScrollView style={s.tabContent}>
        <View style={s.infoCard}>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Code</Text>
            <Text style={s.infoValue}>{fournisseur.code}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Nom</Text>
            <Text style={s.infoValue}>{fournisseur.nom}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Email</Text>
            <Text style={s.infoValue}>{fournisseur.email || '—'}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Téléphone</Text>
            <Text style={s.infoValue}>{fournisseur.telephone || '—'}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Adresse</Text>
            <Text style={s.infoValue}>{fournisseur.adresse || '—'}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Contact</Text>
            <Text style={s.infoValue}>{fournisseur.contact_nom || '—'}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>NIF</Text>
            <Text style={s.infoValue}>{fournisseur.nif || '—'}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Conditions paiement</Text>
            <Text style={s.infoValue}>{fournisseur.conditions_paiement || '—'}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Délai livraison (jours)</Text>
            <Text style={s.infoValue}>{fournisseur.delai_livraison ?? '—'}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Statut</Text>
            <View style={[s.badge, { backgroundColor: fournisseur.actif ? COLORS.primaryLight : COLORS.grayLight }]}>
              <Text style={{ color: fournisseur.actif ? COLORS.primary : COLORS.gray }}>
                {fournisseur.actif ? 'Actif' : 'Inactif'}
              </Text>
            </View>
          </View>
          {fournisseur.notes && (
            <View style={s.infoRow}>
              <Text style={s.infoLabel}>Notes</Text>
              <Text style={s.infoValue}>{fournisseur.notes}</Text>
            </View>
          )}
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Créé le</Text>
            <Text style={s.infoValue}>{formatDate(fournisseur.created_at)}</Text>
          </View>
          {fournisseur.updated_at && (
            <View style={s.infoRow}>
              <Text style={s.infoLabel}>Mis à jour</Text>
              <Text style={s.infoValue}>{formatDate(fournisseur.updated_at)}</Text>
            </View>
          )}
        </View>
      </ScrollView>
    );
  };

  const renderBons = () => {
    if (loadingBons) return <ActivityIndicator style={s.loader} />;
    if (bons.length === 0) {
      return (
        <View style={s.emptyContainer}>
          <Ionicons name="document-text-outline" size={48} color={COLORS.gray} />
          <Text style={s.emptyText}>Aucun bon de commande</Text>
        </View>
      );
    }
    return (
      <FlatList
        data={bons}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.bcCard}
            onPress={() => history.push(`/(app)/bons-commande/${item.id}` as any)}
          >
            <View style={s.bcHeader}>
              <Text style={s.bcCode}>{item.code}</Text>
              <View style={[s.bcStatut, { backgroundColor: getStatutColor(item.statut) }]}>
                <Text style={s.bcStatutText}>{item.statut}</Text>
              </View>
            </View>
            <Text style={s.bcDate}>Commande : {formatDate(item.date_commande)}</Text>
            {item.date_livraison_prevue && (
              <Text style={s.bcDate}>Livraison prévue : {formatDate(item.date_livraison_prevue)}</Text>
            )}
            <Text style={s.bcTotal}>Total TTC : {format(item.total_ttc)}</Text>
            {item.statut === 'brouillon' && canEdit && (
              <View style={s.bcActions}>
                <TouchableOpacity
                  style={[s.bcBtn, { backgroundColor: COLORS.primary }]}
                  onPress={() => handleEnvoyerBC(item.id)}
                >
                  <Text style={s.bcBtnText}>Envoyer</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.bcBtn, { backgroundColor: COLORS.danger }]}
                  onPress={() => handleAnnulerBC(item.id)}
                >
                  <Text style={s.bcBtnText}>Annuler</Text>
                </TouchableOpacity>
              </View>
            )}
            {item.statut === 'envoye' && canEdit && (
              <View style={s.bcActions}>
                <TouchableOpacity
                  style={[s.bcBtn, { backgroundColor: COLORS.success }]}
                  onPress={() => handleReceptionnerBC(item.id)}
                >
                  <Text style={s.bcBtnText}>Réceptionner</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.bcBtn, { backgroundColor: COLORS.danger }]}
                  onPress={() => handleAnnulerBC(item.id)}
                >
                  <Text style={s.bcBtnText}>Annuler</Text>
                </TouchableOpacity>
              </View>
            )}
          </TouchableOpacity>
        )}
        contentContainerStyle={s.listContent}
      />
    );
  };

  const renderProduits = () => {
    if (loadingProduits) return <ActivityIndicator style={s.loader} />;
    if (produits.length === 0) {
      return (
        <View style={s.emptyContainer}>
          <Ionicons name="cube-outline" size={48} color={COLORS.gray} />
          <Text style={s.emptyText}>Aucun produit acheté chez ce fournisseur</Text>
          {canEdit && (
            <TouchableOpacity
              style={s.addProduitBtn}
              onPress={() => history.push(`/(app)/fournisseurs/${fournisseurId}/prix` as any)}
            >
              <Text style={s.addProduitBtnText}>Ajouter un produit</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }
    return (
      <FlatList
        data={produits}
        keyExtractor={(item) => item.id_produit.toString()}
        renderItem={({ item }) => (
          <View style={s.produitCard}>
            <View style={s.produitHeader}>
              <Text style={s.produitNom}>{item.produit_nom}</Text>
              <Text style={s.produitPrix}>{format(item.prix_ht)}</Text>
            </View>
            <View style={s.produitStats}>
              {item.nb_commandes > 0 && (
                <Text style={s.produitStat}>{item.nb_commandes} commande(s)</Text>
              )}
              {item.prix_min_ht && item.prix_max_ht && (
                <Text style={s.produitStat}>
                  Min: {format(item.prix_min_ht)} / Max: {format(item.prix_max_ht)}
                </Text>
              )}
              {item.derniere_commande && (
                <Text style={s.produitStat}>Dernier achat: {formatDate(item.derniere_commande)}</Text>
              )}
            </View>
            {canEdit && (
              <View style={s.produitActions}>
                <TouchableOpacity
                  style={s.produitActionBtn}
                  onPress={() => history.push(`/(app)/fournisseurs/${fournisseurId}/prix?produitId=${item.id_produit}` as any)}
                >
                  <Ionicons name="pencil" size={14} color={COLORS.info} />
                  <Text style={s.produitActionText}>Modifier prix</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
        contentContainerStyle={s.listContent}
      />
    );
  };

  const getStatutColor = (statut: string) => {
    switch (statut) {
      case 'brouillon': return COLORS.grayLight;
      case 'envoye': return COLORS.info;
      case 'recu': return COLORS.success;
      case 'partiellement_recu': return COLORS.warning;
      case 'annule': return COLORS.danger;
      default: return COLORS.gray;
    }
  };

  if (loading && !fournisseur) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={s.headerTitle} numberOfLines={1}>
          {fournisseur?.nom || 'Fournisseur'}
        </Text>
        {canEdit && (
          <TouchableOpacity onPress={() => setEditModalVisible(true)}>
            <Ionicons name="pencil" size={22} color={COLORS.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Onglets */}
      <View style={s.tabs}>
        <TouchableOpacity
          style={[s.tab, activeTab === 'infos' && s.activeTab]}
          onPress={() => setActiveTab('infos')}
        >
          <Text style={[s.tabText, activeTab === 'infos' && s.activeTabText]}>Infos</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tab, activeTab === 'bons' && s.activeTab]}
          onPress={() => setActiveTab('bons')}
        >
          <Text style={[s.tabText, activeTab === 'bons' && s.activeTabText]}>Bons</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tab, activeTab === 'produits' && s.activeTab]}
          onPress={() => setActiveTab('produits')}
        >
          <Text style={[s.tabText, activeTab === 'produits' && s.activeTabText]}>Produits</Text>
        </TouchableOpacity>
      </View>

      {/* Contenu onglet */}
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />
        }
      >
        {activeTab === 'infos' && renderInfos()}
        {activeTab === 'bons' && renderBons()}
        {activeTab === 'produits' && renderProduits()}
      </ScrollView>

      {/* Modal d'édition du fournisseur */}
      <Modal visible={editModalVisible} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <ScrollView contentContainerStyle={s.modalScroll}>
            <View style={s.modalContent}>
              <Text style={s.modalTitle}>Modifier le fournisseur</Text>
              <TextInput
                style={s.input}
                placeholder="Nom *"
                value={editForm.nom}
                onChangeText={(t) => setEditForm({ ...editForm, nom: t })}
              />
              <TextInput
                style={s.input}
                placeholder="Email"
                keyboardType="email-address"
                value={editForm.email || ''}
                onChangeText={(t) => setEditForm({ ...editForm, email: t })}
              />
              <TextInput
                style={s.input}
                placeholder="Téléphone"
                keyboardType="phone-pad"
                value={editForm.telephone || ''}
                onChangeText={(t) => setEditForm({ ...editForm, telephone: t })}
              />
              <TextInput
                style={s.input}
                placeholder="Adresse"
                value={editForm.adresse || ''}
                onChangeText={(t) => setEditForm({ ...editForm, adresse: t })}
              />
              <TextInput
                style={s.input}
                placeholder="Nom du contact"
                value={editForm.contact_nom || ''}
                onChangeText={(t) => setEditForm({ ...editForm, contact_nom: t })}
              />
              <TextInput
                style={s.input}
                placeholder="NIF"
                value={editForm.nif || ''}
                onChangeText={(t) => setEditForm({ ...editForm, nif: t })}
              />
              <TextInput
                style={s.input}
                placeholder="Conditions paiement (ex: 30 jours)"
                value={editForm.conditions_paiement || ''}
                onChangeText={(t) => setEditForm({ ...editForm, conditions_paiement: t })}
              />
              <TextInput
                style={s.input}
                placeholder="Délai livraison (jours)"
                keyboardType="number-pad"
                value={editForm.delai_livraison?.toString() || ''}
                onChangeText={(t) => setEditForm({ ...editForm, delai_livraison: t ? parseInt(t, 10) : undefined })}
              />
              <TextInput
                style={s.input}
                placeholder="Notes"
                multiline
                numberOfLines={3}
                value={editForm.notes || ''}
                onChangeText={(t) => setEditForm({ ...editForm, notes: t })}
              />
              <View style={s.switchRow}>
                <Text>Actif</Text>
                <TouchableOpacity
                  onPress={() => setEditForm({ ...editForm, actif: !editForm.actif })}
                  style={[s.switch, { backgroundColor: editForm.actif ? COLORS.primary : COLORS.grayLight }]}
                >
                  <View style={[s.switchKnob, { transform: [{ translateX: editForm.actif ? 20 : 0 }] }]} />
                </TouchableOpacity>
              </View>
              <View style={s.modalButtons}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setEditModalVisible(false)}>
                  <Text>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={handleUpdateFournisseur} disabled={saving}>
                  {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff' }}>Enregistrer</Text>}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 55,
    paddingBottom: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, flex: 1, marginLeft: 12 },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  activeTab: { borderBottomWidth: 2, borderBottomColor: COLORS.primary },
  tabText: { fontSize: 14, color: COLORS.gray },
  activeTabText: { color: COLORS.primary, fontWeight: '600' },
  tabContent: { padding: 16 },
  infoCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, elevation: 1 },
  infoRow: { flexDirection: 'row', marginBottom: 12 },
  infoLabel: { width: 130, fontSize: 14, fontWeight: '500', color: COLORS.gray },
  infoValue: { flex: 1, fontSize: 14, color: COLORS.secondary },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: 'flex-start' },
  loader: { marginTop: 40 },
  emptyContainer: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  emptyText: { fontSize: 14, color: COLORS.gray, marginTop: 12, textAlign: 'center' },
  listContent: { padding: 16 },
  bcCard: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 12, elevation: 1 },
  bcHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  bcCode: { fontSize: 14, fontWeight: 'bold', color: COLORS.secondary },
  bcStatut: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  bcStatutText: { fontSize: 10, fontWeight: '600', color: '#fff' },
  bcDate: { fontSize: 12, color: COLORS.gray, marginBottom: 4 },
  bcTotal: { fontSize: 13, fontWeight: '500', color: COLORS.primary, marginBottom: 8 },
  bcActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  bcBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  bcBtnText: { fontSize: 12, color: '#fff', fontWeight: '500' },
  produitCard: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 12, elevation: 1 },
  produitHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  produitNom: { fontSize: 14, fontWeight: '600', color: COLORS.secondary, flex: 1 },
  produitPrix: { fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  produitStats: { marginBottom: 8 },
  produitStat: { fontSize: 11, color: COLORS.gray, marginBottom: 2 },
  produitActions: { flexDirection: 'row', justifyContent: 'flex-end' },
  produitActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  produitActionText: { fontSize: 12, color: COLORS.info },
  addProduitBtn: { marginTop: 16, backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  addProduitBtnText: { color: '#fff', fontWeight: '500' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center' },
  modalScroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16, textAlign: 'center' },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 15 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  switch: { width: 44, height: 24, borderRadius: 12, padding: 2 },
  switchKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  modalButtons: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  saveBtn: { flex: 1, padding: 12, borderRadius: 8, backgroundColor: COLORS.primary, alignItems: 'center' },
});