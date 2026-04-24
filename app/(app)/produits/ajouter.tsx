// app/(app)/produits/ajouter.tsx — Pharmy-C v4.2
import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, Platform, Modal,
  KeyboardAvoidingView, Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { produitService } from '../../../src/services/produitService';
import { COLORS } from '../../../src/constants/colors';
import { useDevise } from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '../../../src/context/NavigationHistoryContext';
//import { useBackNavigation } from '@/src/hooks/useBackNavigation';

const CATEGORIES = [
  'Médicament', 'Parapharmacie', 'Matériel médical',
  'Complément alimentaire', 'Cosmétique', 'Autre',
];

// ─── Reset helper ─────────────────────────────────────────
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
    imageUri:           null as string | null, // uri locale pour preview avant upload
  };
}

export default function AjouterProduitScreen() {
  const router = useRouter();
  //const { goBack } = useBackNavigation('/(app)/produits');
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

  const history = useNavigationHistory(); // pour accès direct à history.back() dans alert

  // ── Dates ──────────────────────────────────────────────
  const formatDateAffichage = (d: Date) =>
    d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const formatDateApi = (d: Date) => d.toISOString().split('T')[0];

  const onDateChange = (_: any, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (selected) set('dateExp')(selected);
    } else {
      if (selected) setTempDate(selected);
    }
  };

  // ── Gestion image ─────────────────────────────────────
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
      set('imageUri')(result.assets[0].uri);
    }
  };

  // ── Calculs en temps réel ───────────────────────────────
  const pv  = parseFloat(prixVente)    || 0;
  const qpb = parseInt(qtParBoite)     || 1;   // blisters par boîte
  const ppb = parseInt(piecesParBlister) || 1; // pièces par blister
  const sb  = parseInt(stockBoite)     || 0;   // stock initial en boîtes

  // Prix calculés
  const prixBlister = pv > 0 ? Math.round(pv / qpb)       : 0;
  const prixPiece   = pv > 0 ? Math.round(pv / qpb / ppb) : 0;

  // Stock calculé
  const totalBlisters = sb * qpb;         // blisters en stock
  const totalPieces   = sb * qpb * ppb;   // pièces en stock

  // ── Sauvegarde ─────────────────────────────────────────
  const handleSave = async () => {
    if (!nom.trim()) { Alert.alert('Erreur', 'Le nom est requis'); return; }
    if (!prixVente || parseFloat(prixVente) <= 0) {
      Alert.alert('Erreur', 'Le prix de vente doit être supérieur à 0'); return;
    }
    if (qpb < 1) { Alert.alert('Erreur', 'Blisters/boîte doit être ≥ 1'); return; }
    if (ppb < 1) { Alert.alert('Erreur', 'Pièces/blister doit être ≥ 1'); return; }

    setLoading(true);
    try {
      // 1. Création du produit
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

      // 2. Upload de l'image si sélectionnée
      if (imageUri && produitId) {
        setUploading(true);
        const formData = new FormData();
        formData.append('file', {
          uri: imageUri,
          name: 'photo.jpg',
          type: 'image/jpeg',
        } as any);
        await produitService.uploadImage(produitId, formData);
      }

      Alert.alert(
        '✅ Produit créé !',
        `${nom.trim()}\n${sb} boîte${sb > 1 ? 's' : ''} · ${totalBlisters} blister${totalBlisters > 1 ? 's' : ''} · ${totalPieces} pièce${totalPieces > 1 ? 's' : ''}`,
        [{
          text: 'Nouveau produit',
          onPress: () => setEtat(getEtatInitial()),   // ← RESET des champs
        }, {
          text: 'Retour',
          onPress: () => history.goBack(),
        }],
      );
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la création');
    } finally {
      setLoading(false);
      setUploading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* ── Header ── */}
      <View style={pa.header}>
        <TouchableOpacity onPress={ history.goBack }
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={pa.title}>Nouveau produit</Text>
        <TouchableOpacity style={pa.saveBtn} onPress={handleSave} disabled={loading}>
          {loading
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={pa.saveBtnText}>Créer</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={pa.body} keyboardShouldPersistTaps="handled">

        {/* ── Section image ── (nouveau) */}
        <Text style={pa.section}>Image du produit</Text>
        <View style={pa.imageSection}>
          {imageUri ? (
            <View style={pa.imagePreview}>
              <Image source={{ uri: imageUri }} style={pa.image} resizeMode="cover" />
              <TouchableOpacity style={pa.deleteImageBtn} onPress={() => set('imageUri')(null)}>
                <Ionicons name="trash" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={pa.noImage}>
              <Ionicons name="image-outline" size={48} color={COLORS.gray} />
              <Text style={pa.noImageText}>Aucune image sélectionnée</Text>
            </View>
          )}
          <TouchableOpacity style={pa.uploadBtn} onPress={pickImage}>
            <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
            <Text style={pa.uploadBtnText}>Ajouter une image</Text>
          </TouchableOpacity>
        </View>

        {/* ── Informations générales ── */}
        <Text style={pa.section}>Informations générales</Text>

        <Field label="Nom du produit *">
          <TextInput style={pa.input} placeholder="Ex: Paracétamol 500mg"
            value={nom} onChangeText={set('nom')} autoCapitalize="words" />
        </Field>

        <Field label="Description">
          <TextInput style={[pa.input, { height: 76, textAlignVertical: 'top' }]}
            placeholder="Description optionnelle" value={description}
            onChangeText={set('description')} multiline />
        </Field>

        <Field label="Catégorie">
          <View style={pa.chips}>
            {CATEGORIES.map(cat => (
              <TouchableOpacity key={cat}
                style={[pa.chip, categorie === cat && pa.chipActive]}
                onPress={() => set('categorie')(categorie === cat ? '' : cat)}>
                <Text style={[pa.chipText, categorie === cat && pa.chipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Field>

        {/* ── Prix ── */}
        <Text style={pa.section}>Prix ({devise.symbole})</Text>
        <View style={pa.row}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Field label={`Prix vente / boîte * (${devise.symbole})`}>
              <TextInput style={pa.input} placeholder="0"
                value={prixVente} onChangeText={set('prixVente')}
                keyboardType="decimal-pad" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label={`Prix gros (${devise.symbole})`}>
              <TextInput style={pa.input} placeholder="0"
                value={prixGros} onChangeText={set('prixGros')}
                keyboardType="decimal-pad" />
            </Field>
          </View>
        </View>

        {/* Preview prix calculés */}
        {pv > 0 && (
          <View style={pa.previewBox}>
            <Text style={pa.previewTitle}>
              <Ionicons name="calculator-outline" size={13} color={COLORS.primary} />
              {' '}Prix calculés automatiquement
            </Text>
            <View style={pa.previewRow}>
              {[
                { label: '1 Boîte',   val: pv,          note: 'prix saisi'     },
                { label: '1 Blister', val: prixBlister,  note: `÷ ${qpb}`      },
                { label: '1 Pièce',   val: prixPiece,    note: `÷ ${qpb} ÷ ${ppb}` },
              ].map(p => (
                <View key={p.label} style={pa.previewItem}>
                  <Text style={pa.previewLabel}>{p.label}</Text>
                  <Text style={pa.previewVal}>
                    {p.val.toLocaleString('fr-FR')} {devise.symbole}
                  </Text>
                  <Text style={pa.previewNote}>{p.note}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ── Conditionnement & Stock ── */}
        <Text style={pa.section}>Conditionnement & Stock</Text>

        {/* Schéma visuel */}
        <View style={pa.schemaBox}>
          <Text style={pa.schemaText}>
            {'1 Boîte  →  '}
            <Text style={pa.schemaBold}>{qpb} blister{qpb > 1 ? 's' : ''}</Text>
            {'  →  '}
            <Text style={pa.schemaBold}>{ppb} pièce{ppb > 1 ? 's' : ''}/blister</Text>
            {'  =  '}
            <Text style={[pa.schemaBold, { color: COLORS.primary }]}>
              {qpb * ppb} pièce{qpb * ppb > 1 ? 's' : ''}/boîte
            </Text>
          </Text>
        </View>

        <View style={pa.row3}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Field label="Blisters / boîte">
              <TextInput style={pa.input} placeholder="1"
                value={qtParBoite} onChangeText={set('qtParBoite')}
                keyboardType="number-pad" />
            </Field>
          </View>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Field label="Pièces / blister">
              <TextInput style={pa.input} placeholder="1"
                value={piecesParBlister} onChangeText={set('piecesParBlister')}
                keyboardType="number-pad" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Stock initial (boîtes)">
              <TextInput style={pa.input} placeholder="0"
                value={stockBoite} onChangeText={set('stockBoite')}
                keyboardType="number-pad" />
            </Field>
          </View>
        </View>

        {/* Preview stock calculé */}
        {sb > 0 && (
          <View style={[pa.previewBox, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}>
            <Text style={[pa.previewTitle, { color: '#16a34a' }]}>
              <Ionicons name="layers-outline" size={13} color="#16a34a" />
              {' '}Stock initial calculé
            </Text>
            <View style={pa.previewRow}>
              {[
                { label: 'Boîtes',    val: `${sb}`,            note: 'stock saisi'          },
                { label: 'Blisters',  val: `${totalBlisters}`, note: `${sb} × ${qpb}`      },
                { label: 'Pièces',    val: `${totalPieces}`,   note: `${sb} × ${qpb} × ${ppb}` },
              ].map(p => (
                <View key={p.label} style={[pa.previewItem, { backgroundColor: '#fff' }]}>
                  <Text style={pa.previewLabel}>{p.label}</Text>
                  <Text style={[pa.previewVal, { color: '#16a34a' }]}>{p.val}</Text>
                  <Text style={pa.previewNote}>{p.note}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <Field label="Seuil d'alerte (pièces)">
          <TextInput style={pa.input} placeholder="5"
            value={seuilAlerte} onChangeText={set('seuilAlerte')}
            keyboardType="number-pad" />
          <Text style={pa.hint}>
            Une alerte sera déclenchée quand le stock total en pièces descend sous ce seuil.
          </Text>
        </Field>

        {/* ── Date d'expiration ── */}
        <Text style={pa.section}>Date d'expiration</Text>
        <Field label="Date d'expiration (optionnelle)">
          <TouchableOpacity
            style={pa.dateBtn}
            onPress={() => { setTempDate(dateExp || new Date()); setShowDatePicker(true); }}
            activeOpacity={0.8}
          >
            <Ionicons name="calendar-outline" size={20}
              color={dateExp ? COLORS.primary : COLORS.gray} />
            <Text style={[pa.dateBtnText, !dateExp && { color: COLORS.gray }]}>
              {dateExp ? formatDateAffichage(dateExp) : 'Sélectionner une date'}
            </Text>
            {dateExp && (
              <TouchableOpacity
                onPress={(e) => { e.stopPropagation(); set('dateExp')(null); }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color={COLORS.gray} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </Field>

        {/* DateTimePicker Android */}
        {showDatePicker && Platform.OS === 'android' && (
          <DateTimePicker
            value={tempDate}
            mode="date"
            display="default"
            onChange={onDateChange}
            minimumDate={new Date()}
          />
        )}

        {/* DateTimePicker iOS */}
        {Platform.OS === 'ios' && (
          <Modal visible={showDatePicker} transparent animationType="slide">
            <View style={pa.dateModalOverlay}>
              <View style={pa.dateModalCard}>
                <View style={pa.dateModalHeader}>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <Text style={pa.dateModalCancel}>Annuler</Text>
                  </TouchableOpacity>
                  <Text style={pa.dateModalTitle}>Date d'expiration</Text>
                  <TouchableOpacity onPress={() => {
                    set('dateExp')(tempDate);
                    setShowDatePicker(false);
                  }}>
                    <Text style={pa.dateModalConfirm}>Confirmer</Text>
                  </TouchableOpacity>
                </View>
                <DateTimePicker
                  value={tempDate}
                  mode="date"
                  display="spinner"
                  onChange={onDateChange}
                  minimumDate={new Date()}
                  locale="fr-FR"
                  style={{ height: 200 }}
                />
              </View>
            </View>
          </Modal>
        )}

        <View style={{ height: 50 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={pa.field}>
      <Text style={pa.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const pa = StyleSheet.create({
  header:            { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:             { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  saveBtn:           { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  saveBtnText:       { color: '#fff', fontWeight: '700', fontSize: 14 },
  body:              { padding: 16 },
  section:           { fontSize: 11, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 1, marginTop: 20, marginBottom: 10 },
  field:             { marginBottom: 12 },
  fieldLabel:        { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  input:             { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 11, fontSize: 15, color: COLORS.secondary, backgroundColor: '#fff' },
  hint:              { fontSize: 11, color: COLORS.gray, marginTop: 5, paddingHorizontal: 2 },
  row:               { flexDirection: 'row' },
  row3:              { flexDirection: 'row' },

  // Catégorie chips
  chips:             { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:              { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: '#fff' },
  chipActive:        { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText:          { fontSize: 13, color: COLORS.gray },
  chipTextActive:    { color: '#fff', fontWeight: '600' },

  // Preview box générique
  previewBox:        { backgroundColor: COLORS.primaryLight, borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#c8f0e0' },
  previewTitle:      { fontSize: 12, fontWeight: '700', color: COLORS.primary, marginBottom: 10 },
  previewRow:        { flexDirection: 'row', gap: 8 },
  previewItem:       { flex: 1, backgroundColor: '#fff', borderRadius: 8, padding: 10, alignItems: 'center' },
  previewLabel:      { fontSize: 11, color: COLORS.gray, marginBottom: 4 },
  previewVal:        { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  previewNote:       { fontSize: 9, color: COLORS.gray, marginTop: 2 },

  // Schéma visuel conditionnement
  schemaBox:         { backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  schemaText:        { fontSize: 12, color: COLORS.gray, textAlign: 'center' },
  schemaBold:        { fontWeight: '700', color: COLORS.secondary },

  // Date picker
  dateBtn:           { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 12, backgroundColor: '#fff' },
  dateBtnText:       { flex: 1, fontSize: 15, color: COLORS.secondary },
  dateModalOverlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  dateModalCard:     { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 30 },
  dateModalHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  dateModalTitle:    { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  dateModalCancel:   { fontSize: 15, color: COLORS.gray },
  dateModalConfirm:  { fontSize: 15, color: COLORS.primary, fontWeight: '700' },

  // Styles pour l'image
  imageSection:      { marginBottom: 20 },
  imagePreview:      { position: 'relative', marginBottom: 12, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f1f5f9' },
  image:             { width: '100%', height: 180, borderRadius: 12 },
  deleteImageBtn:    { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.6)', padding: 8, borderRadius: 20 },
  noImage:           { backgroundColor: '#f8fafc', height: 180, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12 },
  noImageText:       { marginTop: 8, fontSize: 13, color: COLORS.gray },
  uploadBtn:         { backgroundColor: COLORS.primary, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 12, borderRadius: 10 },
  uploadBtnText:     { color: '#fff', fontWeight: '600', fontSize: 14 },
});


