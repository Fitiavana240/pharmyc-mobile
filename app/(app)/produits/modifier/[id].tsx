// app/(app)/produits/modifier/[id].tsx
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, Platform, Modal,
  KeyboardAvoidingView, Image, BackHandler,
} from 'react-native';
import { useLocalSearchParams, useRouter, useNavigation } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { produitService } from '../../../../src/services/produitService';
import { useAuth } from '../../../../src/context/AuthContext';
import { COLORS } from '../../../../src/constants/colors';
import { useDevise } from '../../../../src/context/DeviseContext';
import { API_BASE_URL } from '../../../../src/constants/config';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

const CATEGORIES = [
  'Médicament', 'Parapharmacie', 'Matériel médical',
  'Complément alimentaire', 'Cosmétique', 'Autre',
];

const ROLES_MODIF = ['proprietaire', 'gestionnaire_stock', 'admin'];

export default function ModifierProduitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const history = useNavigationHistory();
  const navigation = useNavigation();
  const { devise } = useDevise();
  const { user } = useAuth();

  const [loadingInit, setLoadingInit] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Champs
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

  // Vérification rôle
  useEffect(() => {
    if (!ROLES_MODIF.includes(user?.role ?? '')) {
      Alert.alert('Accès refusé', 'Seuls le propriétaire et le gestionnaire peuvent modifier un produit.', [
        { text: 'OK', onPress: () => history.replace('/(app)/produits') },
      ]);
    }
  }, [user]);

  // Chargement du produit
  useEffect(() => {
    produitService.getProduit(Number(id))
      .then(res => {
        const p = (res as any)?.data ?? res;
        if (!p) { history.replace('/(app)/produits'); return; }
        setNom(String(p.nom ?? ''));
        setDescription(String(p.description ?? ''));
        setPrixVente(String(p.prix_vente ?? ''));
        setPrixGros(p.prix_gros ? String(p.prix_gros) : '');
        setStockBoite(String(p.stock_boite ?? 0));
        setQtParBoite(String(p.quantite_par_boite ?? 1));
        setPiecesParBlister(String(p.pieces_par_plaquette ?? 1));
        setSeuilAlerte(String(p.seuil_alerte ?? 5));
        setCategorie(p.categorie ?? '');
        if (p.date_expiration) setDateExp(new Date(p.date_expiration));
        setImageUrl(p.image_url ?? null);
      })
      .catch(() => { Alert.alert('Erreur', 'Produit introuvable'); history.replace('/(app)/produits'); })
      .finally(() => setLoadingInit(false));
  }, [id]);

  // // Gestion du bouton physique Retour
  // useEffect(() => {
  //   const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
  //     router.replace('/(app)/produits');
  //     return true;
  //   });
  //   return () => backHandler.remove();
  // }, [router]);

  // Personnalisation de la flèche retour dans le header
  useEffect(() => {
    navigation.setOptions({
      // headerLeft: () => (
      //   <TouchableOpacity
      //     onPress={() => history.goBack()}
      //     hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      //     style={{ marginLeft: 14 }}
      //   >
      //     <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
      //   </TouchableOpacity>
      // ),
    });
  }, [navigation]);

  // Calculs
  const pv = parseFloat(prixVente) || 0;
  const qpb = parseInt(qtParBoite) || 1;
  const ppb = parseInt(piecesParBlister) || 1;
  const sb = parseInt(stockBoite) || 0;

  const prixBlister = pv > 0 ? Math.round(pv / qpb) : 0;
  const prixPiece = pv > 0 ? Math.round(pv / qpb / ppb) : 0;
  const totalBlisters = sb * qpb;
  const totalPieces = sb * qpb * ppb;

  const formatDateAffichage = (d: Date) =>
    d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const formatDateApi = (d: Date) => d.toISOString().split('T')[0];

  const onDateChange = (_: any, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (selected) setDateExp(selected);
    } else {
      if (selected) setTempDate(selected);
    }
  };

  const fullImageUrl = imageUrl ? `${API_BASE_URL}${imageUrl}` : null;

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
      formData.append('file', {
        uri,
        name: 'photo.jpg',
        type: 'image/jpeg',
      } as any);
      setUploading(true);
      try {
        await produitService.uploadImage(Number(id), formData);
        const res = await produitService.getProduit(Number(id));
        const p = (res as any)?.data ?? res;
        setImageUrl(p.image_url);
        Alert.alert('Succès', 'Image mise à jour');
      } catch (e: any) {
        Alert.alert('Erreur', e.response?.data?.detail || 'Échec de l’upload');
      } finally {
        setUploading(false);
      }
    }
  };

  const deleteImage = async () => {
    if (!imageUrl) return;
    Alert.alert(
      'Supprimer l’image ?',
      'Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await produitService.deleteImage(Number(id));
              setImageUrl(null);
              Alert.alert('Image supprimée');
            } catch (e: any) {
              Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de supprimer');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  const handleSave = async () => {
    if (!nom.trim()) { Alert.alert('Erreur', 'Le nom est requis'); return; }
    if (!prixVente || parseFloat(prixVente) <= 0) {
      Alert.alert('Erreur', 'Le prix de vente doit être supérieur à 0'); return;
    }
    if (qpb < 1) { Alert.alert('Erreur', 'Blisters/boîte doit être ≥ 1'); return; }
    if (ppb < 1) { Alert.alert('Erreur', 'Pièces/blister doit être ≥ 1'); return; }

    setSaving(true);
    try {
      await produitService.updateProduit(Number(id), {
        nom: nom.trim(),
        description: description.trim() || undefined,
        prix_vente: parseFloat(prixVente),
        prix_gros: prixGros ? parseFloat(prixGros) : undefined,
        stock_boite: sb,
        quantite_par_boite: qpb,
        pieces_par_plaquette: ppb,
        seuil_alerte: parseInt(seuilAlerte) || 0,
        categorie: categorie || undefined,
        date_expiration: dateExp ? formatDateApi(dateExp) : null,
      });

      Alert.alert('✅ Produit mis à jour', nom.trim(), [
        { text: 'OK', onPress: () => history.replace(`/(app)/produits/${id}`) },
      ]);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la mise à jour');
    } finally {
      setSaving(false);
    }
  };

  if (loadingInit) return (
    <View style={styles.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header personnalisé (car on a désactivé le header par défaut) */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => history.replace('/(app)/produits')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Modifier le produit</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.saveBtnText}>Enregistrer</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">

        {/* Section image */}
        <Text style={styles.section}>Image du produit</Text>
        <View style={styles.imageSection}>
          {fullImageUrl ? (
            <View style={styles.imagePreview}>
              <Image source={{ uri: fullImageUrl }} style={styles.image} resizeMode="cover" />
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
            {uploading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
                <Text style={styles.uploadBtnText}>Changer l’image</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Informations générales */}
        <Text style={styles.section}>Informations générales</Text>

        <Field label="Nom du produit *">
          <TextInput style={styles.input} value={nom} onChangeText={setNom}
            placeholder="Ex: Paracétamol 500mg" autoCapitalize="words" />
        </Field>

        <Field label="Description">
          <TextInput style={[styles.input, { height: 76, textAlignVertical: 'top' }]}
            value={description} onChangeText={setDescription}
            placeholder="Description optionnelle" multiline />
        </Field>

        <Field label="Catégorie">
          <View style={styles.chips}>
            {CATEGORIES.map(cat => (
              <TouchableOpacity key={cat}
                style={[styles.chip, categorie === cat && styles.chipActive]}
                onPress={() => setCategorie(categorie === cat ? '' : cat)}>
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
              <TextInput style={styles.input} value={prixVente} onChangeText={setPrixVente}
                placeholder="0" keyboardType="decimal-pad" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label={`Prix gros (${devise.symbole})`}>
              <TextInput style={styles.input} value={prixGros} onChangeText={setPrixGros}
                placeholder="0" keyboardType="decimal-pad" />
            </Field>
          </View>
        </View>

        {pv > 0 && (
          <View style={styles.previewBox}>
            <Text style={styles.previewTitle}>
              <Ionicons name="calculator-outline" size={13} color={COLORS.primary} />
              {' '}Prix calculés automatiquement
            </Text>
            <View style={styles.previewRow}>
              {[
                { label: '1 Boîte', val: pv, note: 'prix saisi' },
                { label: '1 Blister', val: prixBlister, note: `÷ ${qpb}` },
                { label: '1 Pièce', val: prixPiece, note: `÷ ${qpb} ÷ ${ppb}` },
              ].map(p => (
                <View key={p.label} style={styles.previewItem}>
                  <Text style={styles.previewLabel}>{p.label}</Text>
                  <Text style={styles.previewVal}>
                    {p.val.toLocaleString('fr-FR')} {devise.symbole}
                  </Text>
                  <Text style={styles.previewNote}>{p.note}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Conditionnement & Stock */}
        <Text style={styles.section}>Conditionnement & Stock</Text>

        <View style={styles.schemaBox}>
          <Text style={styles.schemaText}>
            {'1 Boîte  →  '}
            <Text style={styles.schemaBold}>{qpb} blister{qpb > 1 ? 's' : ''}</Text>
            {'  →  '}
            <Text style={styles.schemaBold}>{ppb} pièce{ppb > 1 ? 's' : ''}/blister</Text>
            {'  =  '}
            <Text style={[styles.schemaBold, { color: COLORS.primary }]}>
              {qpb * ppb} pièces/boîte
            </Text>
          </Text>
        </View>

        <View style={styles.row3}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Field label="Blisters / boîte">
              <TextInput style={styles.input} value={qtParBoite} onChangeText={setQtParBoite}
                placeholder="1" keyboardType="number-pad" />
            </Field>
          </View>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Field label="Pièces / blister">
              <TextInput style={styles.input} value={piecesParBlister}
                onChangeText={setPiecesParBlister} placeholder="1" keyboardType="number-pad" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Stock (boîtes)">
              <TextInput style={styles.input} value={stockBoite} onChangeText={setStockBoite}
                placeholder="0" keyboardType="number-pad" />
            </Field>
          </View>
        </View>

        {sb > 0 && (
          <View style={[styles.previewBox, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}>
            <Text style={[styles.previewTitle, { color: '#16a34a' }]}>
              <Ionicons name="layers-outline" size={13} color="#16a34a" />
              {' '}Stock calculé
            </Text>
            <View style={styles.previewRow}>
              {[
                { label: 'Boîtes', val: `${sb}`, note: 'saisi' },
                { label: 'Blisters', val: `${totalBlisters}`, note: `${sb}×${qpb}` },
                { label: 'Pièces', val: `${totalPieces}`, note: `${sb}×${qpb}×${ppb}` },
              ].map(p => (
                <View key={p.label} style={[styles.previewItem, { backgroundColor: '#fff' }]}>
                  <Text style={styles.previewLabel}>{p.label}</Text>
                  <Text style={[styles.previewVal, { color: '#16a34a' }]}>{p.val}</Text>
                  <Text style={styles.previewNote}>{p.note}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <Field label="Seuil d'alerte (pièces)">
          <TextInput style={styles.input} value={seuilAlerte} onChangeText={setSeuilAlerte}
            placeholder="5" keyboardType="number-pad" />
          <Text style={styles.hint}>
            Alerte déclenchée quand le stock total en pièces passe sous ce seuil.
          </Text>
        </Field>

        {/* Date d'expiration */}
        <Text style={styles.section}>Date d'expiration</Text>
        <Field label="Date d'expiration (optionnelle)">
          <TouchableOpacity
            style={styles.dateBtn}
            onPress={() => { setTempDate(dateExp || new Date()); setShowDatePicker(true); }}
            activeOpacity={0.8}
          >
            <Ionicons name="calendar-outline" size={20}
              color={dateExp ? COLORS.primary : COLORS.gray} />
            <Text style={[styles.dateBtnText, !dateExp && { color: COLORS.gray }]}>
              {dateExp
                ? formatDateAffichage(dateExp)
                : 'Aucune date sélectionnée'}
            </Text>
            {dateExp && (
              <TouchableOpacity
                onPress={(e) => { e.stopPropagation(); setDateExp(null); }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color={COLORS.gray} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </Field>

        {showDatePicker && Platform.OS === 'android' && (
          <DateTimePicker value={tempDate} mode="date" display="default"
            onChange={onDateChange} minimumDate={new Date()} />
        )}

        {Platform.OS === 'ios' && (
          <Modal visible={showDatePicker} transparent animationType="slide">
            <View style={styles.dateModalOverlay}>
              <View style={styles.dateModalCard}>
                <View style={styles.dateModalHeader}>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <Text style={styles.dateModalCancel}>Annuler</Text>
                  </TouchableOpacity>
                  <Text style={styles.dateModalTitle}>Date d'expiration</Text>
                  <TouchableOpacity onPress={() => { setDateExp(tempDate); setShowDatePicker(false); }}>
                    <Text style={styles.dateModalConfirm}>Confirmer</Text>
                  </TouchableOpacity>
                </View>
                <DateTimePicker value={tempDate} mode="date" display="spinner"
                  onChange={onDateChange} minimumDate={new Date()}
                  locale="fr-FR" style={{ height: 200 }} />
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
    paddingVertical: 14,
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
  schemaBold: { fontWeight: '700', color: COLORS.secondary },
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
});