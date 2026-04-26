// app/(app)/produits/ajouter.tsx — Version avec image fonctionnelle (galerie + caméra)

import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, Platform, Modal,
  KeyboardAvoidingView, Image, FlatList,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { produitService } from '../../../src/services/produitService';
import { fournisseurService } from '../../../src/services/fournisseurService';
import { prixFournisseurService } from '../../../src/services/prixFournisseurService';
import { COLORS } from '../../../src/constants/colors';
import { useDevise } from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '../../../src/context/NavigationHistoryContext';
import { Fournisseur } from '../../../src/types';

const CATEGORIES = [
  'Médicament', 'Parapharmacie', 'Matériel médical',
  'Complément alimentaire', 'Cosmétique', 'Autre',
];

function getEtatInitial() {
  return {
    nom:                '',
    description:        '',
    prixVente:          '',
    prixGros:           '',
    stockBoite:         '0',
    qtParBoite:         '1',
    piecesParBlister:   '1',
    seuilAlerte:        '5',
    categorie:          '',
    dateExp:            null as Date | null,
    imageUri:           null as string | null,
  };
}

export default function AjouterProduitScreen() {
  const history = useNavigationHistory();
  const { devise } = useDevise();

  const [etat, setEtat] = useState(getEtatInitial());
  const { nom, description, prixVente, prixGros, stockBoite,
          qtParBoite, piecesParBlister, seuilAlerte, categorie,
          dateExp, imageUri } = etat;
  const set = (champ: string) => (val: any) =>
    setEtat(prev => ({ ...prev, [champ]: val }));

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempDate, setTempDate]             = useState(new Date());
  const [loading, setLoading]               = useState(false);
  const [uploading, setUploading]           = useState(false);
  const [createdProductId, setCreatedProductId] = useState<number | null>(null);

  // État pour le modal prix fournisseur
  const [showPrixModal, setShowPrixModal] = useState(false);
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [selectedFournisseur, setSelectedFournisseur] = useState<Fournisseur | null>(null);
  const [prixAchat, setPrixAchat] = useState('');
  const [loadingPrix, setLoadingPrix] = useState(false);
  const [searchFournisseur, setSearchFournisseur] = useState('');

  // Sous-modal pour ajouter un fournisseur
  const [showAddFournisseurModal, setShowAddFournisseurModal] = useState(false);
  const [newFournisseurForm, setNewFournisseurForm] = useState({
    nom: '', email: '', telephone: '', contact_nom: '',
    conditions_paiement: '', delai_livraison: '',
  });
  const [savingFournisseur, setSavingFournisseur] = useState(false);

  // Helper dates
  const formatDateApi = (d: Date) => d.toISOString().split('T')[0];
  const formatDateAffichage = (d: Date) =>
    d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const onDateChange = (_: any, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (selected) set('dateExp')(selected);
    } else {
      if (selected) setTempDate(selected);
    }
  };

  // Demander les permissions
  const requestPermissions = async (type: 'gallery' | 'camera') => {
    if (type === 'gallery') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission refusée', 'Impossible d’accéder à la galerie.');
        return false;
      }
    } else {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission refusée', 'Impossible d’accéder à la caméra.');
        return false;
      }
    }
    return true;
  };

  // Prendre une photo
  const takePhoto = async () => {
    const granted = await requestPermissions('camera');
    if (!granted) return;
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images, // Correction du warning
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0].uri) {
      // Ajouter un timestamp pour forcer le re-rendu de l'image
      const uri = result.assets[0].uri + '?t=' + Date.now();
      set('imageUri')(uri);
    }
  };

  // Choisir depuis la galerie
  const pickImage = async () => {
    const granted = await requestPermissions('gallery');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images, // Correction du warning
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0].uri) {
      // Ajouter un timestamp pour forcer le re-rendu de l'image
      const uri = result.assets[0].uri + '?t=' + Date.now();
      set('imageUri')(uri);
    }
  };

  // Calculs pour l'affichage
  const pv  = parseFloat(prixVente)    || 0;
  const qpb = parseInt(qtParBoite)     || 1;
  const ppb = parseInt(piecesParBlister) || 1;
  const sb  = parseInt(stockBoite)     || 0;
  const prixBlister = pv > 0 ? Math.round(pv / qpb) : 0;
  const prixPiece   = pv > 0 ? Math.round(pv / qpb / ppb) : 0;
  const totalBlisters = sb * qpb;
  const totalPieces   = sb * qpb * ppb;

  // Sauvegarde principale
  const handleSave = async () => {
    if (!nom.trim()) { Alert.alert('Erreur', 'Le nom est requis'); return; }
    if (!prixVente || parseFloat(prixVente) <= 0) {
      Alert.alert('Erreur', 'Le prix de vente doit être > 0'); return;
    }
    if (qpb < 1) { Alert.alert('Erreur', 'Blisters/boîte ≥ 1'); return; }
    if (ppb < 1) { Alert.alert('Erreur', 'Pièces/blister ≥ 1'); return; }

    setLoading(true);
    try {
      const createRes = await produitService.createProduit({
        nom:                  nom.trim(),
        description:          description.trim() || undefined,
        prix_vente:           parseFloat(prixVente),
        prix_gros:            prixGros ? parseFloat(prixGros) : undefined,
        stock_boite:          sb,
        quantite_par_boite:   qpb,
        pieces_par_plaquette: ppb,
        seuil_alerte:         parseInt(seuilAlerte) || 0,
        categorie:            categorie || undefined,
        date_expiration:      dateExp ? formatDateApi(dateExp) : undefined,
      });
      const produitId = (createRes.data as any)?.id ?? (createRes as any)?.id;
      setCreatedProductId(produitId);

      // Upload image (nettoyer le timestamp de l'URI)
      if (imageUri && produitId) {
        setUploading(true);
        const cleanUri = imageUri.split('?')[0]; // enlever le timestamp
        const formData = new FormData();
        formData.append('file', {
          uri: cleanUri,
          name: 'photo.jpg',
          type: 'image/jpeg',
        } as any);
        await produitService.uploadImage(produitId, formData);
      }

      // Charger la liste des fournisseurs et proposer l'ajout de prix
      const fournisseursRes = await fournisseurService.getFournisseurs();
      const fournisseursData = (fournisseursRes as any)?.data ?? fournisseursRes;
      if (Array.isArray(fournisseursData) && fournisseursData.length > 0) {
        setFournisseurs(fournisseursData);
        setShowPrixModal(true);
      } else {
        Alert.alert('✅ Produit créé !', `${nom.trim()} ajouté.`, [
          { text: 'OK', onPress: () => history.goBack() },
        ]);
      }
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la création');
    } finally {
      setLoading(false);
      setUploading(false);
    }
  };

  // Ajout du prix fournisseur
  const handleAddPrixFournisseur = async () => {
    if (!createdProductId) return;
    if (!selectedFournisseur) {
      Alert.alert('Erreur', 'Sélectionnez un fournisseur');
      return;
    }
    const prix = parseFloat(prixAchat);
    if (isNaN(prix) || prix <= 0) {
      Alert.alert('Erreur', 'Prix d’achat invalide');
      return;
    }
    setLoadingPrix(true);
    try {
      await prixFournisseurService.upsert({
        id_produit: createdProductId,
        id_fournisseur: selectedFournisseur.id,
        prix_ht: prix,
      });
      Alert.alert('✅ Prix enregistré', `Prix d’achat pour ${selectedFournisseur.nom} sauvegardé.`, [
        { text: 'OK', onPress: () => history.goBack() },
      ]);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Échec de l’enregistrement');
    } finally {
      setLoadingPrix(false);
      setShowPrixModal(false);
    }
  };

  // Création d'un nouveau fournisseur depuis la sous-modale
  const handleCreateFournisseur = async () => {
    if (!newFournisseurForm.nom.trim()) {
      Alert.alert('Erreur', 'Le nom du fournisseur est requis');
      return;
    }
    setSavingFournisseur(true);
    try {
      const res = await fournisseurService.createFournisseur({
        nom: newFournisseurForm.nom.trim(),
        email: newFournisseurForm.email || undefined,
        telephone: newFournisseurForm.telephone || undefined,
        contact_nom: newFournisseurForm.contact_nom || undefined,
        conditions_paiement: newFournisseurForm.conditions_paiement || undefined,
        delai_livraison: newFournisseurForm.delai_livraison ? parseInt(newFournisseurForm.delai_livraison) : undefined,
        actif: true,
      });
      const newFournisseur = (res as any)?.data ?? res;
      setFournisseurs(prev => [...prev, newFournisseur]);
      setSelectedFournisseur(newFournisseur);
      setShowAddFournisseurModal(false);
      setNewFournisseurForm({
        nom: '', email: '', telephone: '', contact_nom: '',
        conditions_paiement: '', delai_livraison: '',
      });
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de créer le fournisseur');
    } finally {
      setSavingFournisseur(false);
    }
  };

  const filtresFournisseurs = searchFournisseur
    ? fournisseurs.filter(f => f.nom.toLowerCase().includes(searchFournisseur.toLowerCase()))
    : fournisseurs;

  // Rendu de la modale principale (prix fournisseur)
  const renderPrixModal = () => (
    <Modal visible={showPrixModal} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Ajouter un prix d’achat</Text>
          <Text style={styles.modalSubtitle}>
            Pour bien gérer la rentabilité, associez ce produit à un fournisseur.
          </Text>

          <Text style={styles.modalLabel}>Fournisseur *</Text>
          <TextInput
            style={styles.input}
            placeholder="Rechercher un fournisseur..."
            value={searchFournisseur}
            onChangeText={setSearchFournisseur}
          />
          <FlatList
            data={filtresFournisseurs}
            keyExtractor={item => item.id.toString()}
            style={{ maxHeight: 180, marginBottom: 8 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.fournisseurItem,
                  selectedFournisseur?.id === item.id && styles.fournisseurItemSelected,
                ]}
                onPress={() => setSelectedFournisseur(item)}
              >
                <Text style={styles.fournisseurNom}>{item.nom}</Text>
                {item.conditions_paiement && (
                  <Text style={styles.fournisseurDetail}>{item.conditions_paiement}</Text>
                )}
              </TouchableOpacity>
            )}
          />

          <TouchableOpacity
            style={styles.addFournisseurBtn}
            onPress={() => setShowAddFournisseurModal(true)}
          >
            <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
            <Text style={styles.addFournisseurText}>Nouveau fournisseur</Text>
          </TouchableOpacity>

          <Text style={styles.modalLabel}>Prix d’achat unitaire HT (par boîte) *</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: 1200"
            value={prixAchat}
            onChangeText={setPrixAchat}
            keyboardType="decimal-pad"
          />

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={[styles.modalBtn, styles.cancelBtn]}
              onPress={() => {
                setShowPrixModal(false);
                history.goBack();
              }}
            >
              <Text style={{ color: COLORS.gray }}>Ignorer</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalBtn, styles.modalSaveBtn]}
              onPress={handleAddPrixFournisseur}
              disabled={loadingPrix}
            >
              {loadingPrix ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: '600' }}>Enregistrer</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // Sous-modale pour créer un fournisseur
  const renderAddFournisseurModal = () => (
    <Modal visible={showAddFournisseurModal} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Nouveau fournisseur</Text>
          <Text style={styles.modalSubtitle}>Ajoutez un fournisseur pour ce produit</Text>

          <Text style={styles.modalLabel}>Nom *</Text>
          <TextInput
            style={styles.input}
            placeholder="Nom du fournisseur"
            value={newFournisseurForm.nom}
            onChangeText={v => setNewFournisseurForm(f => ({ ...f, nom: v }))}
          />
          <Text style={styles.modalLabel}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="email@fournisseur.com"
            value={newFournisseurForm.email}
            onChangeText={v => setNewFournisseurForm(f => ({ ...f, email: v }))}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Text style={styles.modalLabel}>Téléphone</Text>
          <TextInput
            style={styles.input}
            placeholder="Téléphone"
            value={newFournisseurForm.telephone}
            onChangeText={v => setNewFournisseurForm(f => ({ ...f, telephone: v }))}
            keyboardType="phone-pad"
          />
          <Text style={styles.modalLabel}>Nom du contact</Text>
          <TextInput
            style={styles.input}
            placeholder="Personne de contact"
            value={newFournisseurForm.contact_nom}
            onChangeText={v => setNewFournisseurForm(f => ({ ...f, contact_nom: v }))}
          />
          <Text style={styles.modalLabel}>Conditions de paiement</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: 30 jours fin de mois"
            value={newFournisseurForm.conditions_paiement}
            onChangeText={v => setNewFournisseurForm(f => ({ ...f, conditions_paiement: v }))}
          />
          <Text style={styles.modalLabel}>Délai de livraison (jours)</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: 7"
            value={newFournisseurForm.delai_livraison}
            onChangeText={v => setNewFournisseurForm(f => ({ ...f, delai_livraison: v }))}
            keyboardType="number-pad"
          />

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={[styles.modalBtn, styles.cancelBtn]}
              onPress={() => setShowAddFournisseurModal(false)}
            >
              <Text>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalBtn, styles.modalSaveBtn]}
              onPress={handleCreateFournisseur}
              disabled={savingFournisseur}
            >
              {savingFournisseur ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: '600' }}>Créer</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Nouveau produit</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>Créer</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>

        {/* Section image avec caméra + galerie */}
        <Text style={styles.section}>Image du produit</Text>
        <View style={styles.imageSection}>
          {imageUri ? (
            <View style={styles.imagePreview}>
              <Image 
                source={{ uri: imageUri }} 
                style={styles.image} 
                resizeMode="cover"
                key={imageUri} // Force le rechargement si l'URI change
              />
              <TouchableOpacity style={styles.deleteImageBtn} onPress={() => set('imageUri')(null)}>
                <Ionicons name="trash" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.noImage}>
              <Ionicons name="image-outline" size={48} color={COLORS.gray} />
              <Text style={styles.noImageText}>Aucune image sélectionnée</Text>
            </View>
          )}
          <View style={styles.imageButtonsRow}>
            <TouchableOpacity style={[styles.imageActionBtn, { backgroundColor: COLORS.primary }]} onPress={pickImage}>
              <Ionicons name="images-outline" size={18} color="#fff" />
              <Text style={styles.imageActionText}>Galerie</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.imageActionBtn, { backgroundColor: '#7c3aed' }]} onPress={takePhoto}>
              <Ionicons name="camera-outline" size={18} color="#fff" />
              <Text style={styles.imageActionText}>Appareil photo</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Informations générales */}
        <Text style={styles.section}>Informations générales</Text>
        <Field label="Nom du produit *">
          <TextInput style={styles.input} placeholder="Ex: Paracétamol 500mg" value={nom} onChangeText={set('nom')} />
        </Field>
        <Field label="Description">
          <TextInput style={[styles.input, { height: 76, textAlignVertical: 'top' }]} placeholder="Description" value={description} onChangeText={set('description')} multiline />
        </Field>
        <Field label="Catégorie">
          <View style={styles.chips}>
            {CATEGORIES.map(cat => (
              <TouchableOpacity key={cat} style={[styles.chip, categorie === cat && styles.chipActive]} onPress={() => set('categorie')(categorie === cat ? '' : cat)}>
                <Text style={[styles.chipText, categorie === cat && styles.chipTextActive]}>{cat}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Field>

        {/* Prix */}
        <Text style={styles.section}>Prix ({devise.symbole})</Text>
        <View style={styles.row}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Field label={`Prix vente / boîte * (${devise.symbole})`}>
              <TextInput style={styles.input} placeholder="0" value={prixVente} onChangeText={set('prixVente')} keyboardType="decimal-pad" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label={`Prix gros (${devise.symbole})`}>
              <TextInput style={styles.input} placeholder="0" value={prixGros} onChangeText={set('prixGros')} keyboardType="decimal-pad" />
            </Field>
          </View>
        </View>

        {pv > 0 && (
          <View style={styles.previewBox}>
            <Text style={styles.previewTitle}>
              <Ionicons name="calculator-outline" size={13} color={COLORS.primary} /> Prix calculés
            </Text>
            <View style={styles.previewRow}>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>1 Boîte</Text><Text style={styles.previewVal}>{pv} {devise.symbole}</Text><Text style={styles.previewNote}>prix saisi</Text></View>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>1 Blister</Text><Text style={styles.previewVal}>{prixBlister} {devise.symbole}</Text><Text style={styles.previewNote}>÷ {qpb}</Text></View>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>1 Pièce</Text><Text style={styles.previewVal}>{prixPiece} {devise.symbole}</Text><Text style={styles.previewNote}>÷ {qpb} ÷ {ppb}</Text></View>
            </View>
          </View>
        )}

        {/* Conditionnement et Stock */}
        <Text style={styles.section}>Conditionnement & Stock</Text>
        <View style={styles.schemaBox}>
          <Text style={styles.schemaText}>
            1 boîte → {qpb} blister{qpb > 1 ? 's' : ''} → {ppb} pièce{ppb > 1 ? 's' : ''}/blister = {qpb * ppb} pièces/boîte
          </Text>
        </View>
        <View style={styles.row3}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Field label="Blisters / boîte"><TextInput style={styles.input} placeholder="1" value={qtParBoite} onChangeText={set('qtParBoite')} keyboardType="number-pad" /></Field>
          </View>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Field label="Pièces / blister"><TextInput style={styles.input} placeholder="1" value={piecesParBlister} onChangeText={set('piecesParBlister')} keyboardType="number-pad" /></Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Stock initial (boîtes)"><TextInput style={styles.input} placeholder="0" value={stockBoite} onChangeText={set('stockBoite')} keyboardType="number-pad" /></Field>
          </View>
        </View>
        {sb > 0 && (
          <View style={[styles.previewBox, { backgroundColor: '#f0fdf4' }]}>
            <Text style={[styles.previewTitle, { color: '#16a34a' }]}>Stock initial calculé</Text>
            <View style={styles.previewRow}>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Boîtes</Text><Text style={styles.previewVal}>{sb}</Text><Text style={styles.previewNote}>saisi</Text></View>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Blisters</Text><Text style={styles.previewVal}>{totalBlisters}</Text><Text style={styles.previewNote}>{sb}×{qpb}</Text></View>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Pièces</Text><Text style={styles.previewVal}>{totalPieces}</Text><Text style={styles.previewNote}>{sb}×{qpb}×{ppb}</Text></View>
            </View>
          </View>
        )}
        <Field label="Seuil d'alerte (pièces)">
          <TextInput style={styles.input} placeholder="5" value={seuilAlerte} onChangeText={set('seuilAlerte')} keyboardType="number-pad" />
          <Text style={styles.hint}>Alerte quand stock total &lt; seuil</Text>
        </Field>

        {/* Date d'expiration */}
        <Text style={styles.section}>Date d'expiration</Text>
        <Field label="Date d'expiration (optionnelle)">
          <TouchableOpacity style={styles.dateBtn} onPress={() => { setTempDate(dateExp || new Date()); setShowDatePicker(true); }}>
            <Ionicons name="calendar-outline" size={20} color={dateExp ? COLORS.primary : COLORS.gray} />
            <Text style={styles.dateBtnText}>{dateExp ? formatDateAffichage(dateExp) : 'Sélectionner une date'}</Text>
            {dateExp && <TouchableOpacity onPress={() => set('dateExp')(null)}><Ionicons name="close-circle" size={18} color={COLORS.gray} /></TouchableOpacity>}
          </TouchableOpacity>
        </Field>

        {showDatePicker && Platform.OS === 'android' && (
          <DateTimePicker value={tempDate} mode="date" display="default" onChange={onDateChange} minimumDate={new Date()} />
        )}
        {Platform.OS === 'ios' && (
          <Modal visible={showDatePicker} transparent animationType="slide">
            <View style={styles.dateModalOverlay}>
              <View style={styles.dateModalCard}>
                <View style={styles.dateModalHeader}>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}><Text style={styles.dateModalCancel}>Annuler</Text></TouchableOpacity>
                  <Text style={styles.dateModalTitle}>Date d'expiration</Text>
                  <TouchableOpacity onPress={() => { set('dateExp')(tempDate); setShowDatePicker(false); }}><Text style={styles.dateModalConfirm}>Confirmer</Text></TouchableOpacity>
                </View>
                <DateTimePicker value={tempDate} mode="date" display="spinner" onChange={onDateChange} minimumDate={new Date()} locale="fr-FR" />
              </View>
            </View>
          </Modal>
        )}

        <View style={{ height: 50 }} />
      </ScrollView>

      {renderPrixModal()}
      {renderAddFournisseurModal()}
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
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
  title: { fontSize: 18, fontWeight: '700', color: COLORS.secondary, flex: 1, marginLeft: 12 },
  saveBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  body: { padding: 16 },
  section: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.gray,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 20,
    marginBottom: 10,
  },
  field: { marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.secondary,
    backgroundColor: '#fff',
  },
  hint: { fontSize: 11, color: COLORS.gray, marginTop: 5, paddingHorizontal: 2 },
  row: { flexDirection: 'row' },
  row3: { flexDirection: 'row' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, color: COLORS.gray },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  previewBox: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#c8f0e0',
  },
  previewTitle: { fontSize: 12, fontWeight: '700', color: COLORS.primary, marginBottom: 10 },
  previewRow: { flexDirection: 'row', gap: 8 },
  previewItem: { flex: 1, backgroundColor: '#fff', borderRadius: 8, padding: 10, alignItems: 'center' },
  previewLabel: { fontSize: 11, color: COLORS.gray, marginBottom: 4 },
  previewVal: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  previewNote: { fontSize: 9, color: COLORS.gray, marginTop: 2 },
  schemaBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  schemaText: { fontSize: 12, color: COLORS.gray, textAlign: 'center' },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  dateBtnText: { flex: 1, fontSize: 15, color: COLORS.secondary },
  dateModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  dateModalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 30,
  },
  dateModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dateModalTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  dateModalCancel: { fontSize: 15, color: COLORS.gray },
  dateModalConfirm: { fontSize: 15, color: COLORS.primary, fontWeight: '700' },
  imageSection: { marginBottom: 20 },
  imagePreview: { position: 'relative', marginBottom: 12, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f1f5f9' },
  image: { width: '100%', height: 180, borderRadius: 12 },
  deleteImageBtn: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.6)', padding: 8, borderRadius: 20 },
  noImage: {
    backgroundColor: '#f8fafc',
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  noImageText: { marginTop: 8, fontSize: 13, color: COLORS.gray },
  imageButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  imageActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
  },
  imageActionText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  uploadBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
  },
  uploadBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#fff', borderRadius: 16, padding: 20, width: '90%', maxHeight: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 8 },
  modalSubtitle: { fontSize: 13, color: COLORS.gray, marginBottom: 16 },
  modalLabel: { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  modalButtons: { flexDirection: 'row', gap: 12, marginTop: 8 },
  modalBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtn: { borderWidth: 1, borderColor: COLORS.border },
  modalSaveBtn: { backgroundColor: COLORS.primary },
  fournisseurItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  fournisseurItemSelected: { backgroundColor: COLORS.primaryLight },
  fournisseurNom: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  fournisseurDetail: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  addFournisseurBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, marginBottom: 12, justifyContent: 'center', borderTopWidth: 1, borderTopColor: COLORS.border, marginTop: 8 },
  addFournisseurText: { fontSize: 13, color: COLORS.primary, fontWeight: '500' },
});

//export default AjouterProduitScreen;