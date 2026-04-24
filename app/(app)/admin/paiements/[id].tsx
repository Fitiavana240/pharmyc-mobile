// app/(app)/admin/paiements/[id].tsx (ou chemin équivalent)
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput, Share, Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { abonnementService } from '../../../../src/services/abonnementService';
import { useDevise } from '../../../../src/context/DeviseContext';
import { COLORS } from '../../../../src/constants/colors';
import { formatDate, formatDateTime } from '../../../../src/utils/formatters';
import { FileViewer } from '../../../../src/components/shared/FileViewer';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function AdminPaiementDetailScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { id } = useLocalSearchParams<{ id: string }>();
  const paiementId = parseInt(id, 10);
  const { format } = useDevise();

  const [paiement, setPaiement] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [rejectModal, setRejectModal] = useState(false);
  const [motifRejet, setMotifRejet] = useState('');
  const [fileViewer, setFileViewer] = useState<{ uri: string; type: 'image' | 'pdf' } | null>(null);
  const [captureUrl, setCaptureUrl] = useState<string | null>(null);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const load = async () => {
    try {
      const res = await abonnementService.getAdminPaiements({ id: paiementId });
      let data = (res as any)?.data ?? res;
      if (Array.isArray(data)) data = data[0];
      setPaiement(data);
    } catch (error) {
      Alert.alert('Erreur', 'Paiement introuvable');
      history.goBack();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Construire l'URL absolue de la capture quand le paiement est chargé
  useEffect(() => {
    if (paiement?.capture_url) {
      setFetchingUrl(true);
      abonnementService.getCaptureUrl(paiement.capture_url)
        .then(url => setCaptureUrl(url))
        .catch(err => {
          console.error('[PaiementDetail] Erreur URL capture', err);
          setCaptureUrl(null);
        })
        .finally(() => setFetchingUrl(false));
    } else {
      setCaptureUrl(null);
    }
  }, [paiement?.capture_url]);

  const handleValider = async () => {
    Alert.alert('Confirmation', 'Valider ce paiement et renouveler l’abonnement ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Valider',
        onPress: async () => {
          setProcessing(true);
          try {
            await abonnementService.validerPaiement(paiementId);
            Alert.alert('Succès', 'Paiement validé, abonnement renouvelé.');
            history.goBack();
          } catch (e: any) {
            Alert.alert('Erreur', e.response?.data?.detail || 'Échec de la validation');
          } finally {
            setProcessing(false);
          }
        },
      },
    ]);
  };

  const handleRejeter = async () => {
    if (!motifRejet.trim()) {
      Alert.alert('Erreur', 'Veuillez saisir un motif de rejet');
      return;
    }
    setProcessing(true);
    try {
      await abonnementService.rejeterPaiement(paiementId, { motif_rejet: motifRejet });
      Alert.alert('Paiement rejeté', 'Le propriétaire en sera informé.');
      history.goBack();
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Échec du rejet');
    } finally {
      setProcessing(false);
      setRejectModal(false);
    }
  };

  const handleOpenInApp = () => {
    setShowMenu(false);
    if (captureUrl) {
      const isPdf = captureUrl.match(/\.pdf$/i);
      setFileViewer({ uri: captureUrl, type: isPdf ? 'pdf' : 'image' });
    }
  };

  const handleOpenInBrowser = () => {
    setShowMenu(false);
    if (captureUrl) Linking.openURL(captureUrl);
  };

  const handleShare = async () => {
    setShowMenu(false);
    if (!captureUrl) return;
    try {
      await Share.share({
        title: 'Justificatif de paiement',
        url: captureUrl,
        message: `Justificatif de paiement pour ${paiement.pharmacie_nom} du ${formatDate(paiement.created_at)}`,
      });
    } catch (error) {
      console.error(error);
    }
  };

  const handleFileAction = () => {
    if (!captureUrl) return;
    setShowMenu(true);
  };

  const isCaptureReady = !fetchingUrl && captureUrl;

  if (loading || !paiement) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // Déterminer si c'est une image ou PDF (pour l'icône)
  const isImage = captureUrl?.match(/\.(jpg|jpeg|png|webp|gif)$/i);
  const isPdf = captureUrl?.match(/\.pdf$/i);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Détail du paiement</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Infos pharmacie */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Pharmacie</Text>
          <Text style={styles.info}>{paiement.pharmacie_nom}</Text>
          <Text style={styles.info}>{paiement.pharmacie_email}</Text>
        </View>

        {/* Détails paiement */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Détails du paiement</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Montant</Text>
            <Text style={styles.value}>{format(paiement.montant)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Moyen</Text>
            <Text style={styles.value}>{paiement.moyen_paiement}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Nombre de mois</Text>
            <Text style={styles.value}>{paiement.nb_mois}</Text>
          </View>
          {paiement.reference && (
            <View style={styles.row}>
              <Text style={styles.label}>Référence</Text>
              <Text style={styles.value}>{paiement.reference}</Text>
            </View>
          )}
          <View style={styles.row}>
            <Text style={styles.label}>Soumis le</Text>
            <Text style={styles.value}>{formatDateTime(paiement.created_at)}</Text>
          </View>
          {paiement.notes && (
            <View style={styles.row}>
              <Text style={styles.label}>Notes</Text>
              <Text style={styles.value}>{paiement.notes}</Text>
            </View>
          )}
        </View>

        {/* Capture */}
        {captureUrl && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Justificatif</Text>
            <TouchableOpacity
              style={styles.captureButton}
              onPress={handleFileAction}
              disabled={!isCaptureReady}
            >
              {fetchingUrl ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <>
                  <Ionicons name={isPdf ? 'document-text' : 'image'} size={24} color={COLORS.primary} />
                  <Text style={styles.captureButtonText}>
                    {isPdf ? 'Voir le PDF' : "Voir l'image"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Actions */}
        {paiement.statut === 'en_attente' && (
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.rejectBtn]}
              onPress={() => setRejectModal(true)}
              disabled={processing}
            >
              <Ionicons name="close-circle-outline" size={20} color="#fff" />
              <Text style={styles.actionBtnText}>Rejeter</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.validateBtn]}
              onPress={handleValider}
              disabled={processing}
            >
              {processing ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                  <Text style={styles.actionBtnText}>Valider</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {paiement.statut === 'rejete' && (
          <View style={styles.rejetCard}>
            <Ionicons name="alert-circle" size={20} color={COLORS.danger} />
            <Text style={styles.rejetText}>
              Rejeté le {formatDate(paiement.date_validation)} – Motif : {paiement.motif_rejet}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Modal de rejet */}
      {rejectModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Motif de rejet</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Expliquez le motif..."
              value={motifRejet}
              onChangeText={setMotifRejet}
              multiline
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelModalBtn} onPress={() => setRejectModal(false)}>
                <Text>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmModalBtn} onPress={handleRejeter} disabled={processing}>
                {processing ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff' }}>Confirmer</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Menu contextuel pour le fichier */}
      {showMenu && captureUrl && (
        <View style={styles.menuOverlay}>
          <TouchableOpacity style={styles.menuBackdrop} onPress={() => setShowMenu(false)} />
          <View style={styles.menuContainer}>
            <TouchableOpacity style={styles.menuItem} onPress={handleOpenInApp}>
              <Ionicons name="eye-outline" size={22} color={COLORS.primary} />
              <Text style={styles.menuText}>Ouvrir dans l'application</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={handleOpenInBrowser}>
              <Ionicons name="open-outline" size={22} color={COLORS.info} />
              <Text style={styles.menuText}>Ouvrir dans le navigateur</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={handleShare}>
              <Ionicons name="share-outline" size={22} color={COLORS.success} />
              <Text style={styles.menuText}>Partager / Imprimer</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuCancel} onPress={() => setShowMenu(false)}>
              <Text style={styles.menuCancelText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* FileViewer */}
      {fileViewer && (
        <FileViewer
          uri={fileViewer.uri}
          type={fileViewer.type}
          visible={!!fileViewer}
          onClose={() => setFileViewer(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.secondary, textAlign: 'center' },
  body: { padding: 16 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, elevation: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary, marginBottom: 10 },
  info: { fontSize: 14, color: COLORS.gray, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  label: { fontSize: 13, color: COLORS.gray },
  value: { fontSize: 13, fontWeight: '500', color: COLORS.secondary },
  captureButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: 8, padding: 12, marginTop: 8 },
  captureButtonText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  actionsRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 14, borderRadius: 10 },
  rejectBtn: { backgroundColor: COLORS.danger },
  validateBtn: { backgroundColor: COLORS.primary },
  actionBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  rejetCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fdedec', borderRadius: 8, padding: 12, marginTop: 8 },
  rejetText: { flex: 1, fontSize: 13, color: COLORS.danger },
  modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 20, width: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 12 },
  modalInput: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 10, marginBottom: 16, minHeight: 80, textAlignVertical: 'top' },
  modalBtns: { flexDirection: 'row', gap: 10 },
  cancelModalBtn: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  confirmModalBtn: { flex: 1, padding: 10, borderRadius: 8, backgroundColor: COLORS.primary, alignItems: 'center' },
  // Styles menu
  menuOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  menuBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  menuContainer: { backgroundColor: '#fff', borderRadius: 16, width: '80%', paddingVertical: 12, elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20, gap: 12 },
  menuText: { fontSize: 16, color: COLORS.secondary },
  menuCancel: { marginTop: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: COLORS.border, alignItems: 'center' },
  menuCancelText: { fontSize: 16, color: COLORS.danger, fontWeight: '600' },
});