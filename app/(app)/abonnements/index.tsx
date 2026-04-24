import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Modal, TextInput, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { abonnementService } from '../../../src/services/abonnementService';
import { useAuth } from '../../../src/context/AuthContext';
import { useDevise } from '../../../src/context/DeviseContext';
import { COLORS } from '../../../src/constants/colors';
import { formatDate } from '../../../src/utils/formatters';
import { ROLES } from '../../../src/constants/roles';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function AbonnementsScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { user } = useAuth();
  const { format } = useDevise();

  const [abonnement, setAbonnement] = useState<any>(null);
  const [paiements, setPaiements] = useState<any[]>([]);
  const [infosPaiement, setInfosPaiement] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({ moyen: 'mvola', reference: '', nb_mois: 1, notes: '' });
  const [captureUri, setCaptureUri] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const isProprietaire = user?.role === ROLES.PROPRIETAIRE || user?.role === ROLES.ADMIN;

  const load = async () => {
    if (!isProprietaire) return;
    try {
      const [aboRes, paiRes, infoRes] = await Promise.all([
        abonnementService.getMonAbonnement(),
        abonnementService.getMesPaiements({ limit: 10 }),
        abonnementService.getInfosPaiement(),
      ]);
      setAbonnement((aboRes as any)?.data ?? aboRes);
      setPaiements((paiRes as any)?.data ?? paiRes);
      setInfosPaiement((infoRes as any)?.data ?? infoRes);
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de charger les informations d’abonnement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const pickCapture = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission requise', 'Autorisez l’accès à la galerie.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setCaptureUri(result.assets[0].uri);
    }
  };

  const soumettrePaiement = async () => {
    if (!form.moyen) {
      Alert.alert('Erreur', 'Veuillez choisir un moyen de paiement');
      return;
    }
    if (form.nb_mois < 1 || form.nb_mois > 12) {
      Alert.alert('Erreur', 'Le nombre de mois doit être entre 1 et 12');
      return;
    }
    setSending(true);
    try {
      const res = await abonnementService.soumettrePaiement({
        moyen_paiement: form.moyen,
        reference: form.reference || undefined,
        nb_mois: form.nb_mois,
        notes: form.notes || undefined,
      });
      const paiement = (res as any)?.data?.paiement;
      if (paiement && captureUri) {
        const formData = new FormData();
        formData.append('file', {
          uri: captureUri,
          name: 'capture.jpg',
          type: 'image/jpeg',
        } as any);
        await abonnementService.uploadCapture(paiement.id, formData);
      }
      Alert.alert('Demande envoyée', 'Votre demande de paiement a été enregistrée. L’administrateur la validera sous 24h.');
      setModalVisible(false);
      setForm({ moyen: 'mvola', reference: '', nb_mois: 1, notes: '' });
      setCaptureUri(null);
      load();
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la soumission');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!isProprietaire) {
    return (
      <View style={styles.centered}>
        <Text>Accès réservé aux propriétaires.</Text>
      </View>
    );
  }

  const a = abonnement;
  const actif = a?.actif ?? false;
  const joursRestants = a?.jours_restants ?? 0;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mon abonnement</Text>
      </View>

      {/* Carte statut */}
      <View style={[styles.card, actif ? styles.cardActif : styles.cardInactif]}>
        <View style={styles.statutRow}>
          <Ionicons name={actif ? 'checkmark-circle' : 'alert-circle'} size={24} color={actif ? COLORS.primary : COLORS.danger} />
          <Text style={[styles.statutTexte, { color: actif ? COLORS.primary : COLORS.danger }]}>
            {actif ? 'Actif' : a?.statut === 'essai' ? 'Période d’essai' : a?.statut === 'expire' ? 'Expiré' : a?.statut === 'suspendu' ? 'Suspendu' : 'Inactif'}
          </Text>
        </View>
        {actif && (
          <Text style={styles.jours}>
            {joursRestants > 0 ? `Expire dans ${joursRestants} jours` : 'Expiré'}
          </Text>
        )}
        {a?.date_debut && a?.date_fin && (
          <Text style={styles.dates}>
            {formatDate(a.date_debut)} → {formatDate(a.date_fin)}
          </Text>
        )}
        {a?.prix_mensuel && (
          <Text style={styles.prix}>Prix mensuel : {format(a.prix_mensuel)}</Text>
        )}
      </View>

      {/* Infos paiement */}
      {infosPaiement && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Coordonnées de paiement</Text>
          <Text style={styles.beneficiaire}>Bénéficiaire : {infosPaiement.beneficiaire_nom}</Text>
          <Text style={styles.beneficiaire}>Email : {infosPaiement.beneficiaire_email}</Text>
          <Text style={styles.instructions}>{infosPaiement.instructions}</Text>
          <View style={styles.moyensList}>
            {infosPaiement.moyens?.map((m: any) => (
              <View key={m.code} style={styles.moyenItem}>
                <Text style={styles.moyenLabel}>{m.label}</Text>
                <Text style={styles.moyenNumero}>{m.numero}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity style={styles.btnPrimary} onPress={() => setModalVisible(true)}>
            <Ionicons name="cash-outline" size={18} color="#fff" />
            <Text style={styles.btnText}>Soumettre un paiement</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Historique des paiements */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Mes paiements</Text>
        {paiements.length === 0 ? (
          <Text style={styles.emptyText}>Aucun paiement enregistré</Text>
        ) : (
          paiements.map((p: any) => (
            <View key={p.id} style={styles.paiementRow}>
              <View style={styles.paiementLeft}>
                <Text style={styles.paiementMontant}>{format(p.montant)}</Text>
                <Text style={styles.paiementDate}>{formatDate(p.created_at)}</Text>
                <Text style={styles.paiementMois}>{p.nb_mois} mois</Text>
              </View>
              <View style={[styles.statutBadge, { backgroundColor: p.statut === 'valide' ? COLORS.primaryLight : p.statut === 'rejete' ? '#fdedec' : '#fef3e2' }]}>
                <Text style={[styles.statutBadgeText, { color: p.statut === 'valide' ? COLORS.primary : p.statut === 'rejete' ? COLORS.danger : COLORS.warning }]}>
                  {p.statut === 'valide' ? 'Validé' : p.statut === 'rejete' ? 'Rejeté' : 'En attente'}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Modal de soumission */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Soumettre un paiement</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Moyen de paiement *</Text>
              <View style={styles.moyenRow}>
                {['mvola', 'airtel_money', 'mobile_money'].map(m => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.moyenChip, form.moyen === m && styles.moyenChipActive]}
                    onPress={() => setForm(f => ({ ...f, moyen: m }))}
                  >
                    <Text style={[styles.moyenChipText, form.moyen === m && { color: '#fff' }]}>
                      {m === 'mvola' ? 'MVola' : m === 'airtel_money' ? 'Airtel Money' : 'Mobile Money'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Référence de transaction (optionnel)</Text>
              <TextInput style={styles.input} placeholder="Ex: TRX123456" value={form.reference} onChangeText={v => setForm(f => ({ ...f, reference: v }))} />

              <Text style={styles.label}>Nombre de mois *</Text>
              <View style={styles.moisRow}>
                {[1, 3, 6, 12].map(m => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.moisChip, form.nb_mois === m && styles.moisChipActive]}
                    onPress={() => setForm(f => ({ ...f, nb_mois: m }))}
                  >
                    <Text style={[styles.moisChipText, form.nb_mois === m && { color: '#fff' }]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Capture d’écran (justificatif)</Text>
              <TouchableOpacity style={styles.uploadBtn} onPress={pickCapture}>
                <Ionicons name="image-outline" size={20} color={COLORS.primary} />
                <Text style={styles.uploadText}>{captureUri ? 'Image sélectionnée' : 'Choisir une image'}</Text>
              </TouchableOpacity>
              {captureUri && (
                <TouchableOpacity style={styles.removeCapture} onPress={() => setCaptureUri(null)}>
                  <Ionicons name="close-circle" size={16} color={COLORS.danger} />
                  <Text style={styles.removeText}>Supprimer l’image</Text>
                </TouchableOpacity>
              )}

              <Text style={styles.label}>Notes (optionnel)</Text>
              <TextInput style={[styles.input, { height: 70, textAlignVertical: 'top' }]} placeholder="Informations supplémentaires..." value={form.notes} onChangeText={v => setForm(f => ({ ...f, notes: v }))} multiline />

              <View style={styles.modalBtns}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                  <Text style={{ color: COLORS.gray }}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.submitBtn} onPress={soumettrePaiement} disabled={sending}>
                  {sending ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff', fontWeight: '600' }}>Envoyer</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  card: { backgroundColor: '#fff', marginHorizontal: 16, marginTop: 12, borderRadius: 12, padding: 16, elevation: 1 },
  cardActif: { borderLeftWidth: 4, borderLeftColor: COLORS.primary },
  cardInactif: { borderLeftWidth: 4, borderLeftColor: COLORS.danger },
  statutRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  statutTexte: { fontSize: 16, fontWeight: '700' },
  jours: { fontSize: 14, color: COLORS.gray, marginBottom: 4 },
  dates: { fontSize: 13, color: COLORS.gray, marginBottom: 4 },
  prix: { fontSize: 15, fontWeight: '600', color: COLORS.primary, marginTop: 4 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary, marginBottom: 12 },
  beneficiaire: { fontSize: 13, color: COLORS.secondary, marginBottom: 2 },
  instructions: { fontSize: 12, color: COLORS.gray, marginTop: 8, lineHeight: 16 },
  moyensList: { marginTop: 12, gap: 8 },
  moyenItem: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: COLORS.primaryLight, padding: 8, borderRadius: 8 },
  moyenLabel: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  moyenNumero: { fontSize: 13, color: COLORS.primary },
  btnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary, borderRadius: 10, padding: 12, marginTop: 12 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  paiementRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  paiementLeft: { flex: 1 },
  paiementMontant: { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  paiementDate: { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  paiementMois: { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  statutBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  statutBadgeText: { fontSize: 11, fontWeight: '600' },
  emptyText: { fontSize: 13, color: COLORS.gray, textAlign: 'center', padding: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 8, padding: 12, fontSize: 15, color: COLORS.secondary },
  moyenRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  moyenChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  moyenChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  moyenChipText: { fontSize: 13, color: COLORS.gray },
  moisRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  moisChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  moisChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  moisChipText: { fontSize: 13, color: COLORS.gray },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 8, padding: 12, backgroundColor: '#fff', marginBottom: 4 },
  uploadText: { fontSize: 14, color: COLORS.primary },
  removeCapture: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, alignSelf: 'flex-start' },
  removeText: { fontSize: 12, color: COLORS.danger },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 20 },
  cancelBtn: { flex: 1, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  submitBtn: { flex: 1, padding: 12, borderRadius: 8, backgroundColor: COLORS.primary, alignItems: 'center' },
});