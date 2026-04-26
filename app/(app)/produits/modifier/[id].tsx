// app/(app)/produits/modifier/[id].tsx - Version avec débogage intégré

import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, Platform, Modal,
  KeyboardAvoidingView, Image, FlatList,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { produitService } from '../../../../src/services/produitService';
import { fournisseurService } from '../../../../src/services/fournisseurService';
import { prixFournisseurService } from '../../../../src/services/prixFournisseurService';
import { useAuth } from '../../../../src/context/AuthContext';
import { COLORS } from '../../../../src/constants/colors';
import { useDevise } from '../../../../src/context/DeviseContext';
import { API_BASE_URL } from '../../../../src/constants/config';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
import { Fournisseur } from '../../../../src/types';

const CATEGORIES = [
  'Médicament', 'Parapharmacie', 'Matériel médical',
  'Complément alimentaire', 'Cosmétique', 'Autre',
];

const ROLES_MODIF = ['proprietaire', 'gestionnaire_stock', 'admin'];

interface PrixFournisseurLocal {
  id_fournisseur: number;
  fournisseur_nom: string;
  prix_ht: number;
  nb_commandes: number;
  derniere_commande?: string;
}

export default function ModifierProduitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const history = useNavigationHistory();
  const { format, devise } = useDevise();
  const { user } = useAuth();

  // États produit
  const [loadingInit, setLoadingInit] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [prixVente, setPrixVente] = useState('');
  const [prixGros, setPrixGros] = useState('');
  const [stockBoite, setStockBoite] = useState('0');
  const [qtParBoite, setQtParBoite] = useState('1');
  const [piecesParBlister, setPiecesParBlister] = useState('1');
  const [seuilAlerte, setSeuilAlerte] = useState('5');
  const [categorie, setCategorie] = useState('');
  const [dateExp, setDateExp] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempDate, setTempDate] = useState(new Date());
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  // États prix fournisseur
  const [prixFournisseurs, setPrixFournisseurs] = useState<PrixFournisseurLocal[]>([]);
  const [loadingPrix, setLoadingPrix] = useState(false);

  // Modals
  const [showAddPrixModal, setShowAddPrixModal] = useState(false);
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [selectedFournisseur, setSelectedFournisseur] = useState<Fournisseur | null>(null);
  const [prixAchat, setPrixAchat] = useState('');
  const [savingPrix, setSavingPrix] = useState(false);
  const [searchFournisseur, setSearchFournisseur] = useState('');

  const [showAddFournisseurModal, setShowAddFournisseurModal] = useState(false);
  const [newFournisseurForm, setNewFournisseurForm] = useState({
    nom: '', email: '', telephone: '', contact_nom: '',
    conditions_paiement: '', delai_livraison: '',
  });
  const [savingFournisseur, setSavingFournisseur] = useState(false);

  // Vérification rôle
  useEffect(() => {
    if (!ROLES_MODIF.includes(user?.role ?? '')) {
      Alert.alert('Accès refusé', 'Seuls propriétaire et gestionnaire peuvent modifier.', [
        { text: 'OK', onPress: () => history.push('/(app)/produits') },
      ]);
    }
  }, [user]);

  // Chargement produit
  useEffect(() => {
    const loadProduct = async () => {
      try {
        const res = await produitService.getProduit(Number(id));
        const p = (res as any)?.data ?? res;
        if (!p) { history.push('/(app)/produits'); return; }
        setNom(p.nom);
        setDescription(p.description || '');
        setPrixVente(String(p.prix_vente));
        setPrixGros(p.prix_gros ? String(p.prix_gros) : '');
        setStockBoite(String(p.stock_boite));
        setQtParBoite(String(p.quantite_par_boite));
        setPiecesParBlister(String(p.pieces_par_plaquette));
        setSeuilAlerte(String(p.seuil_alerte));
        setCategorie(p.categorie || '');
        if (p.date_expiration) setDateExp(new Date(p.date_expiration));
        setImageUrl(p.image_url);
      } catch {
        Alert.alert('Erreur', 'Produit introuvable');
        history.goBack();
      } finally {
        setLoadingInit(false);
      }
    };
    loadProduct();
  }, [id]);

  // Fonction de chargement des prix fournisseur avec débogage
  const loadPrix = async () => {
    if (!id) return;
    setLoadingPrix(true);
    try {
      const res = await prixFournisseurService.parProduit(Number(id));
      // Récupération brute
      const rawData = (res as any)?.data ?? res;
      
      // AFFICHER LA STRUCTURE EXACTE POUR DÉBOGUER
      // Alert.alert(
      //   '🔍 Structure des prix', 
      //   JSON.stringify(rawData, null, 2).slice(0, 800), 
      //   [{ text: 'OK' }]
      // );
      
      // Parsing adaptatif
      let prixArray = [];
      if (Array.isArray(rawData)) {
        prixArray = rawData;
      } else if (rawData && typeof rawData === 'object') {
        // Chercher un tableau dans les propriétés courantes
        const possibleKeys = ['produits', 'prix', 'items', 'data', 'results', 'fournisseurs'];
        for (const key of possibleKeys) {
          if (Array.isArray(rawData[key])) {
            prixArray = rawData[key];
            break;
          }
        }
        // Si aucun tableau trouvé, mais que l'objet a id_produit, c'est un seul élément
        if (prixArray.length === 0 && rawData.id_produit !== undefined) {
          prixArray = [rawData];
        }
      }
      

      // Transformation
      // const formatted = prixArray.map(p => ({
      //   id_fournisseur: p.id_fournisseur,
      //   fournisseur_nom: p.fournisseur_nom,
      //   prix_ht: p.prix_ht,
      //   nb_commandes: p.nb_commandes || 0,
      //   derniere_commande: p.derniere_commande,
      // }));
      
      // console.log('Prix chargés:', formatted);
      // setPrixFournisseurs(formatted);
    } catch (error: any) {
      console.error('Erreur chargement prix:', error);
      Alert.alert('Erreur', 'Impossible de charger les prix fournisseur');
      setPrixFournisseurs([]);
    } finally {
      setLoadingPrix(false);
    }
  };

  // Rechargement manuel
  const forceReloadPrix = () => {
    loadPrix();
  };

  useEffect(() => {
    loadPrix();
  }, [id]);

  // Gestion image
  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission refusée', 'Impossible d’accéder à la galerie.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0].uri) {
      const uri = result.assets[0].uri;
      const formData = new FormData();
      formData.append('file', { uri, name: 'photo.jpg', type: 'image/jpeg' } as any);
      setUploading(true);
      try {
        await produitService.uploadImage(Number(id), formData);
        const res = await produitService.getProduit(Number(id));
        const p = (res as any)?.data ?? res;
        setImageUrl(p.image_url);
        Alert.alert('Succès', 'Image mise à jour');
      } catch (e: any) {
        Alert.alert('Erreur', e.response?.data?.detail || 'Upload échoué');
      } finally {
        setUploading(false);
      }
    }
  };

  const deleteImage = async () => {
    if (!imageUrl) return;
    Alert.alert('Supprimer l’image ?', 'Action irréversible.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive', onPress: async () => {
          setDeleting(true);
          try {
            await produitService.deleteImage(Number(id));
            setImageUrl(null);
            Alert.alert('Image supprimée');
          } catch (e: any) {
            Alert.alert('Erreur', e.response?.data?.detail);
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  };

  // Gestion prix fournisseur
  const loadFournisseurs = async () => {
    try {
      const res = await fournisseurService.getFournisseurs();
      setFournisseurs((res as any)?.data ?? res);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les fournisseurs');
    }
  };

  const handleOpenAddPrix = () => {
    loadFournisseurs();
    setSelectedFournisseur(null);
    setPrixAchat('');
    setSearchFournisseur('');
    setShowAddPrixModal(true);
  };

  const handleAddPrix = async () => {
    if (!selectedFournisseur) { Alert.alert('Erreur', 'Sélectionnez un fournisseur'); return; }
    const prix = parseFloat(prixAchat);
    if (isNaN(prix) || prix <= 0) { Alert.alert('Erreur', 'Prix invalide'); return; }
    setSavingPrix(true);
    try {
      await prixFournisseurService.upsert({
        id_produit: Number(id),
        id_fournisseur: selectedFournisseur.id,
        prix_ht: prix,
      });
      await loadPrix(); // Recharger après ajout
      setShowAddPrixModal(false);
      Alert.alert('Succès', 'Prix ajouté');
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Échec');
    } finally {
      setSavingPrix(false);
    }
  };

  const handleDeletePrix = (idFournisseur: number) => {
    Alert.alert('Supprimer', 'Supprimer ce prix fournisseur ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive', onPress: async () => {
          try {
            await prixFournisseurService.delete(Number(id), idFournisseur);
            await loadPrix();
            Alert.alert('Supprimé');
          } catch (e: any) {
            Alert.alert('Erreur', e.response?.data?.detail);
          }
        },
      },
    ]);
  };

  const handleCreateFournisseur = async () => {
    if (!newFournisseurForm.nom.trim()) { Alert.alert('Erreur', 'Le nom est requis'); return; }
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
      Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de créer');
    } finally {
      setSavingFournisseur(false);
    }
  };

  const filtresFournisseurs = searchFournisseur
    ? fournisseurs.filter(f => f.nom.toLowerCase().includes(searchFournisseur.toLowerCase()))
    : fournisseurs;

  // Sauvegarde produit
  const handleSave = async () => {
    if (!nom.trim()) { Alert.alert('Erreur', 'Le nom est requis'); return; }
    if (!prixVente || parseFloat(prixVente) <= 0) {
      Alert.alert('Erreur', 'Le prix de vente doit être > 0'); return;
    }
    const qpb = parseInt(qtParBoite) || 1;
    const ppb = parseInt(piecesParBlister) || 1;
    if (qpb < 1 || ppb < 1) { Alert.alert('Erreur', 'Valeurs de conditionnement invalides'); return; }

    setSaving(true);
    try {
      await produitService.updateProduit(Number(id), {
        nom: nom.trim(),
        description: description.trim() || undefined,
        prix_vente: parseFloat(prixVente),
        prix_gros: prixGros ? parseFloat(prixGros) : undefined,
        stock_boite: parseInt(stockBoite) || 0,
        quantite_par_boite: qpb,
        pieces_par_plaquette: ppb,
        seuil_alerte: parseInt(seuilAlerte) || 0,
        categorie: categorie || undefined,
        date_expiration: dateExp ? dateExp.toISOString().split('T')[0] : null,
      });
      Alert.alert('✅ Produit mis à jour', nom, [
        { text: 'OK', onPress: () => history.replace(`/(app)/produits/${id}`) },
      ]);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la mise à jour');
    } finally {
      setSaving(false);
    }
  };

  // Helpers date
  const formatDateAffichage = (d: Date) =>
    d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const onDateChange = (_: any, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (selected) setDateExp(selected);
    } else if (selected) setTempDate(selected);
  };

  const pv = parseFloat(prixVente) || 0;
  const qpb = parseInt(qtParBoite) || 1;
  const ppb = parseInt(piecesParBlister) || 1;
  const sb = parseInt(stockBoite) || 0;
  const prixBlister = pv > 0 ? Math.round(pv / qpb) : 0;
  const prixPiece = pv > 0 ? Math.round(pv / qpb / ppb) : 0;
  const totalBlisters = sb * qpb;
  const totalPieces = sb * qpb * ppb;

  if (loadingInit) return <View style={styles.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => history.push('/(app)/produits')}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Modifier le produit</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>Enregistrer</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>

        {/* Section image */}
        <Text style={styles.section}>Image</Text>
        <View style={styles.imageSection}>
          {imageUrl ? (
            <View style={styles.imagePreview}>
              <Image source={{ uri: `${API_BASE_URL}${imageUrl}` }} style={styles.image} resizeMode="cover" />
              <TouchableOpacity style={styles.deleteImageBtn} onPress={deleteImage} disabled={deleting}>
                {deleting ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="trash" size={20} color="#fff" />}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.noImage}>
              <Ionicons name="image-outline" size={48} color={COLORS.gray} />
              <Text style={styles.noImageText}>Aucune image</Text>
            </View>
          )}
          <TouchableOpacity style={styles.uploadBtn} onPress={pickImage} disabled={uploading}>
            {uploading ? <ActivityIndicator size="small" color="#fff" /> : (
              <><Ionicons name="cloud-upload-outline" size={18} color="#fff" /><Text style={styles.uploadBtnText}>Changer l’image</Text></>
            )}
          </TouchableOpacity>
        </View>

        {/* Informations générales */}
        <Text style={styles.section}>Informations générales</Text>
        <Field label="Nom *"><TextInput style={styles.input} value={nom} onChangeText={setNom} placeholder="Nom" /></Field>
        <Field label="Description"><TextInput style={[styles.input, { height: 76 }]} value={description} onChangeText={setDescription} multiline placeholder="Description" /></Field>
        <Field label="Catégorie">
          <View style={styles.chips}>
            {CATEGORIES.map(cat => (
              <TouchableOpacity key={cat} style={[styles.chip, categorie === cat && styles.chipActive]} onPress={() => setCategorie(categorie === cat ? '' : cat)}>
                <Text style={[styles.chipText, categorie === cat && styles.chipTextActive]}>{cat}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Field>

        {/* Prix */}
        <Text style={styles.section}>Prix ({devise.symbole})</Text>
        <View style={styles.row}>
          <View style={{ flex: 1, marginRight: 8 }}><Field label="Vente / boîte *"><TextInput style={styles.input} value={prixVente} onChangeText={setPrixVente} keyboardType="decimal-pad" /></Field></View>
          <View style={{ flex: 1 }}><Field label="Prix gros"><TextInput style={styles.input} value={prixGros} onChangeText={setPrixGros} keyboardType="decimal-pad" /></Field></View>
        </View>
        {pv > 0 && (
          <View style={styles.previewBox}>
            <Text style={styles.previewTitle}>Prix unitaires</Text>
            <View style={styles.previewRow}>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Boîte</Text><Text style={styles.previewVal}>{format(pv)}</Text></View>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Blister</Text><Text style={styles.previewVal}>{format(prixBlister)}</Text></View>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Pièce</Text><Text style={styles.previewVal}>{format(prixPiece)}</Text></View>
            </View>
          </View>
        )}

        {/* Conditionnement stock */}
        <Text style={styles.section}>Conditionnement & Stock</Text>
        <View style={styles.schemaBox}><Text style={styles.schemaText}>1 boîte = {qpb} blister(s) × {ppb} pièce(s) = {qpb * ppb} pièces/boîte</Text></View>
        <View style={styles.row3}>
          <View style={{ flex: 1, marginRight: 6 }}><Field label="Blisters/boîte"><TextInput style={styles.input} value={qtParBoite} onChangeText={setQtParBoite} keyboardType="number-pad" /></Field></View>
          <View style={{ flex: 1, marginRight: 6 }}><Field label="Pièces/blister"><TextInput style={styles.input} value={piecesParBlister} onChangeText={setPiecesParBlister} keyboardType="number-pad" /></Field></View>
          <View style={{ flex: 1 }}><Field label="Stock (boîtes)"><TextInput style={styles.input} value={stockBoite} onChangeText={setStockBoite} keyboardType="number-pad" /></Field></View>
        </View>
        {sb > 0 && (
          <View style={[styles.previewBox, { backgroundColor: '#f0fdf4' }]}>
            <Text style={[styles.previewTitle, { color: '#16a34a' }]}>Stock calculé</Text>
            <View style={styles.previewRow}>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Boîtes</Text><Text style={styles.previewVal}>{sb}</Text></View>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Blisters</Text><Text style={styles.previewVal}>{totalBlisters}</Text></View>
              <View style={styles.previewItem}><Text style={styles.previewLabel}>Pièces</Text><Text style={styles.previewVal}>{totalPieces}</Text></View>
            </View>
          </View>
        )}
        <Field label="Seuil d'alerte (pièces)"><TextInput style={styles.input} value={seuilAlerte} onChangeText={setSeuilAlerte} keyboardType="number-pad" /></Field>

        {/* Date expiration */}
        <Text style={styles.section}>Date d'expiration</Text>
        <Field label="Date">
          <TouchableOpacity style={styles.dateBtn} onPress={() => { setTempDate(dateExp || new Date()); setShowDatePicker(true); }}>
            <Ionicons name="calendar-outline" size={20} color={dateExp ? COLORS.primary : COLORS.gray} />
            <Text style={styles.dateBtnText}>{dateExp ? formatDateAffichage(dateExp) : 'Sélectionner une date'}</Text>
            {dateExp && <TouchableOpacity onPress={() => setDateExp(null)}><Ionicons name="close-circle" size={18} color={COLORS.gray} /></TouchableOpacity>}
          </TouchableOpacity>
        </Field>
        {showDatePicker && Platform.OS === 'android' && <DateTimePicker value={tempDate} mode="date" onChange={onDateChange} minimumDate={new Date()} />}
        {Platform.OS === 'ios' && (
          <Modal transparent animationType="slide" visible={showDatePicker}>
            <View style={styles.dateModalOverlay}>
              <View style={styles.dateModalCard}>
                <View style={styles.dateModalHeader}>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}><Text style={styles.dateModalCancel}>Annuler</Text></TouchableOpacity>
                  <Text style={styles.dateModalTitle}>Date d'expiration</Text>
                  <TouchableOpacity onPress={() => { setDateExp(tempDate); setShowDatePicker(false); }}><Text style={styles.dateModalConfirm}>Confirmer</Text></TouchableOpacity>
                </View>
                <DateTimePicker value={tempDate} mode="date" display="spinner" onChange={onDateChange} minimumDate={new Date()} locale="fr-FR" />
              </View>
            </View>
          </Modal>
        )}

        {/* SECTION PRIX FOURNISSEUR */}
        <Text style={styles.section}>Prix d'achat fournisseur</Text>
        <View style={styles.prixFournisseurContainer}>
          {loadingPrix ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : prixFournisseurs.length === 0 ? (
            <View style={styles.noPrixContainer}>
              <Text style={styles.noPrixText}>Aucun prix fournisseur enregistré</Text>
              <TouchableOpacity style={styles.addPrixBtn} onPress={handleOpenAddPrix}>
                <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
                <Text style={styles.addPrixBtnText}>Ajouter un prix d'achat</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.addPrixBtn, { marginTop: 8, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 8 }]} 
                onPress={forceReloadPrix}>
                <Ionicons name="refresh-outline" size={18} color={COLORS.warning} />
                <Text style={[styles.addPrixBtnText, { color: COLORS.warning }]}>Forcer rechargement</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {prixFournisseurs.map(pf => (
                <View key={pf.id_fournisseur} style={styles.prixFournisseurCard}>
                  <View style={styles.prixFournisseurHeader}>
                    <Text style={styles.prixFournisseurNom}>{pf.fournisseur_nom}</Text>
                    <TouchableOpacity onPress={() => handleDeletePrix(pf.id_fournisseur)}>
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.prixFournisseurPrix}>{format(pf.prix_ht)} HT/boîte</Text>
                  {pf.nb_commandes > 0 && (
                    <Text style={styles.prixFournisseurInfo}>
                      {pf.nb_commandes} commande(s) · Dernier achat: {pf.derniere_commande || '—'}
                    </Text>
                  )}
                </View>
              ))}
              <TouchableOpacity style={styles.addPrixBtnSecondary} onPress={handleOpenAddPrix}>
                <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
                <Text style={styles.addPrixBtnText}>Ajouter un autre fournisseur</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={{ height: 50 }} />
      </ScrollView>

      {/* Modal ajout prix */}
      <Modal visible={showAddPrixModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Ajouter un prix d'achat</Text>
            <TextInput style={styles.input} placeholder="Rechercher un fournisseur..." value={searchFournisseur} onChangeText={setSearchFournisseur} />
            <FlatList data={filtresFournisseurs} keyExtractor={item => item.id.toString()} style={{ maxHeight: 180 }}
              renderItem={({ item }) => (
                <TouchableOpacity style={[styles.fournisseurItem, selectedFournisseur?.id === item.id && styles.fournisseurItemSelected]} onPress={() => setSelectedFournisseur(item)}>
                  <Text style={styles.fournisseurNom}>{item.nom}</Text>
                </TouchableOpacity>
              )} />
            <TouchableOpacity style={styles.addFournisseurBtn} onPress={() => setShowAddFournisseurModal(true)}>
              <Ionicons name="add-circle-outline" size={16} color={COLORS.primary} />
              <Text style={styles.addFournisseurText}>Nouveau fournisseur</Text>
            </TouchableOpacity>
            <Text style={styles.modalLabel}>Prix d'achat unitaire HT (par boîte)</Text>
            <TextInput style={styles.input} placeholder="Ex: 1200" value={prixAchat} onChangeText={setPrixAchat} keyboardType="decimal-pad" />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn]} onPress={() => setShowAddPrixModal(false)}><Text>Annuler</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalSaveBtn]} onPress={handleAddPrix} disabled={savingPrix}>
                {savingPrix ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff' }}>Ajouter</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal création fournisseur */}
      <Modal visible={showAddFournisseurModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Nouveau fournisseur</Text>
            <TextInput style={styles.input} placeholder="Nom *" value={newFournisseurForm.nom} onChangeText={v => setNewFournisseurForm(f => ({ ...f, nom: v }))} />
            <TextInput style={styles.input} placeholder="Email" value={newFournisseurForm.email} onChangeText={v => setNewFournisseurForm(f => ({ ...f, email: v }))} keyboardType="email-address" />
            <TextInput style={styles.input} placeholder="Téléphone" value={newFournisseurForm.telephone} onChangeText={v => setNewFournisseurForm(f => ({ ...f, telephone: v }))} />
            <TextInput style={styles.input} placeholder="Contact" value={newFournisseurForm.contact_nom} onChangeText={v => setNewFournisseurForm(f => ({ ...f, contact_nom: v }))} />
            <TextInput style={styles.input} placeholder="Conditions paiement" value={newFournisseurForm.conditions_paiement} onChangeText={v => setNewFournisseurForm(f => ({ ...f, conditions_paiement: v }))} />
            <TextInput style={styles.input} placeholder="Délai livraison (jours)" value={newFournisseurForm.delai_livraison} onChangeText={v => setNewFournisseurForm(f => ({ ...f, delai_livraison: v }))} keyboardType="number-pad" />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn]} onPress={() => setShowAddFournisseurModal(false)}><Text>Annuler</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalSaveBtn]} onPress={handleCreateFournisseur} disabled={savingFournisseur}>
                {savingFournisseur ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff' }}>Créer</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  title: { fontSize: 17, fontWeight: '700', color: COLORS.secondary, flex: 1, marginLeft: 12 },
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
  row: { flexDirection: 'row' },
  row3: { flexDirection: 'row', gap: 8 },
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
  },
  previewTitle: { fontSize: 12, fontWeight: '700', color: COLORS.primary, marginBottom: 10 },
  previewRow: { flexDirection: 'row', gap: 8 },
  previewItem: { flex: 1, backgroundColor: '#fff', borderRadius: 8, padding: 10, alignItems: 'center' },
  previewLabel: { fontSize: 11, color: COLORS.gray },
  previewVal: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  schemaBox: { backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  schemaText: { fontSize: 12, color: COLORS.gray, textAlign: 'center' },
  dateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10,
    paddingHorizontal: 13, paddingVertical: 12, backgroundColor: '#fff',
  },
  dateBtnText: { flex: 1, fontSize: 15, color: COLORS.secondary },
  dateModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  dateModalCard: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 30 },
  dateModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  dateModalTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  dateModalCancel: { fontSize: 15, color: COLORS.gray },
  dateModalConfirm: { fontSize: 15, color: COLORS.primary, fontWeight: '700' },
  imageSection: { marginBottom: 20 },
  imagePreview: { position: 'relative', marginBottom: 12, borderRadius: 12, overflow: 'hidden' },
  image: { width: '100%', height: 180 },
  deleteImageBtn: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.6)', padding: 8, borderRadius: 20 },
  noImage: { backgroundColor: '#f8fafc', height: 180, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12 },
  noImageText: { marginTop: 8, fontSize: 13, color: COLORS.gray },
  uploadBtn: { backgroundColor: COLORS.primary, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 12, borderRadius: 10 },
  uploadBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  // Prix fournisseur
  prixFournisseurContainer: { marginBottom: 16 },
  noPrixContainer: { alignItems: 'center', padding: 20, backgroundColor: '#f8fafc', borderRadius: 12 },
  noPrixText: { fontSize: 13, color: COLORS.gray, marginBottom: 12 },
  addPrixBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  addPrixBtnSecondary: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center', marginTop: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  addPrixBtnText: { fontSize: 13, color: COLORS.primary, fontWeight: '500' },
  prixFournisseurCard: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1 },
  prixFournisseurHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  prixFournisseurNom: { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  prixFournisseurPrix: { fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  prixFournisseurInfo: { fontSize: 11, color: COLORS.gray, marginTop: 4 },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#fff', borderRadius: 16, padding: 20, width: '90%', maxHeight: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 8 },
  modalLabel: { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  modalButtons: { flexDirection: 'row', gap: 12, marginTop: 8 },
  modalBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtn: { borderWidth: 1, borderColor: COLORS.border },
  modalSaveBtn: { backgroundColor: COLORS.primary },
  fournisseurItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  fournisseurItemSelected: { backgroundColor: COLORS.primaryLight },
  fournisseurNom: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  addFournisseurBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, marginBottom: 12 },
  addFournisseurText: { fontSize: 13, color: COLORS.primary, fontWeight: '500' },
});

// export default ModifierProduitScreen;