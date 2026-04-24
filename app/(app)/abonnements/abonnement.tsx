import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput, Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { abonnementService } from '../../../src/services/abonnementService';
import { useAuth } from '../../../src/context/AuthContext';
import { COLORS } from '../../../src/constants/colors';
import { formatDate, formatDateTime } from '../../../src/utils/formatters';
import { useDevise } from '../../../src/context/DeviseContext';
import { useBackNavigation } from '../../../src/hooks/useBackNavigation';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function MonAbonnementScreen() {
  const router     = useRouter();
  const history = useNavigationHistory();
  const { goBack } = useBackNavigation('/(app)/dashboard');
  const { format } = useDevise();

  // ✅ Récupérer le statut passé par AuthContext si redirigé depuis login
  const { statut: statutParam } = useLocalSearchParams<{ statut?: string }>();

  const [loading,       setLoading]       = useState(true);
  const [abonnement,    setAbonnement]    = useState<any>(null);
  const [historique,    setHistorique]    = useState<any[]>([]);
  const [showPaiement,  setShowPaiement]  = useState(false);
  const [soumettre,     setSoumettre]     = useState(false);
  const [moyen,         setMoyen]         = useState<string>('mvola');
  const [nbMois,        setNbMois]        = useState(1);
  const [reference,     setReference]     = useState('');
  const [notes,         setNotes]         = useState('');
  const [captureFile,   setCaptureFile]   = useState<any>(null);
  const [infosPaiement, setInfosPaiement] = useState<any>(null);

  const load = async () => {
    try {
      const [resAbonnement, resHistorique, resInfos] = await Promise.all([
        abonnementService.getMonAbonnement(),
        abonnementService.getMesPaiements({ limit: 10 }),
        abonnementService.getInfosPaiement(),
      ]);
      setAbonnement((resAbonnement as any).data);
      setHistorique((resHistorique as any).data);
      setInfosPaiement((resInfos as any).data);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les informations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
    });
    if (!result.canceled) {
      setCaptureFile({
        uri:  result.assets[0].uri,
        name: 'capture.jpg',
        type: 'image/jpeg',
      });
    }
  };

  const handleSoumettrePaiement = async () => {
    if (!moyen || nbMois < 1) {
      Alert.alert('Erreur', 'Veuillez choisir un moyen et le nombre de mois');
      return;
    }
    setSoumettre(true);
    try {
      const res       = await abonnementService.soumettrePaiement({
        moyen_paiement: moyen,
        reference:      reference || undefined,
        nb_mois:        nbMois,
        notes:          notes || undefined,
      });
      const paiementId = (res as any).data.paiement.id;

      if (captureFile) {
        const formData = new FormData();
        formData.append('file', {
          uri:  captureFile.uri,
          name: captureFile.name,
          type: captureFile.type,
        } as any);
        await abonnementService.uploadCapture(paiementId, formData);
      }

      Alert.alert(
        'Demande envoyée',
        "Votre demande de paiement a été soumise. L'administrateur la traitera prochainement.",
      );
      setShowPaiement(false);
      load();

    } catch (err: any) {
      // ✅ error.message formaté par l'intercepteur api.ts
      Alert.alert('Erreur', err.message || "Échec de l'envoi");
    } finally {
      setSoumettre(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const abo          = abonnement || {};
  type Statut = 'actif' | 'essai' | 'expire' | 'suspendu' | 'inactif';
  const statut       = (abo.statut as Statut | string) || statutParam || 'expire';
  const actif        = abo.actif;
  const estSuspendu  = statut === 'suspendu';
  const expireBientot = abo.jours_restants <= 7 && abo.jours_restants > 0;

  // ✅ Le bouton renouveler apparaît si : expiré OU suspendu OU essai
  const peutRenouveler = !actif || statut === 'essai' || estSuspendu;

  const labelMap: Record<Statut, string> = {
    actif:    'Actif',
    essai:    'Essai gratuit',
    expire:   'Expiré',
    suspendu: 'Suspendu',
    inactif:  'Inactif',
  };
  const labelStatut = labelMap[statut as Statut] ?? statut;

  const couleurStatut = actif && !estSuspendu ? COLORS.primary : COLORS.danger;

  return (
    <ScrollView style={styles.container}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Mon abonnement</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* ── Carte statut ── */}
      <View style={[styles.card, { borderLeftColor: couleurStatut, borderLeftWidth: 4 }]}>
        <Text style={styles.cardTitle}>Statut</Text>

        <View style={styles.statutRow}>
          <View style={[styles.statutDot, { backgroundColor: couleurStatut }]} />
          <Text style={styles.statutText}>{labelStatut}</Text>
        </View>

        {actif && !estSuspendu && (
          <>
            <Text style={styles.info}>Expire le : {formatDate(abo.date_fin)}</Text>
            <Text style={[styles.info, { color: expireBientot ? COLORS.warning : COLORS.gray }]}>
              {abo.jours_restants} jours restants
            </Text>
          </>
        )}

        {/* ✅ Message suspendu */}
        {estSuspendu && (
          <Text style={[styles.info, { color: COLORS.danger }]}>
            Votre compte a été suspendu par l'administrateur.{'\n'}
            Contactez le support Pharmy-C pour rétablir votre accès.
          </Text>
        )}

        {/* Message expiré (pas suspendu) */}
        {!actif && !estSuspendu && (
          <Text style={styles.info}>
            Votre accès a expiré. Soumettez un paiement pour renouveler.
          </Text>
        )}
      </View>

      {/* ── Bouton renouveler ── */}
      {peutRenouveler && (
        <TouchableOpacity style={styles.renewBtn} onPress={() => setShowPaiement(true)}>
          <Ionicons name="card-outline" size={20} color="#fff" />
          <Text style={styles.renewBtnText}>
            {estSuspendu ? 'Contacter / Soumettre un paiement' : 'Renouveler mon abonnement'}
          </Text>
        </TouchableOpacity>
      )}

      {/* ── Historique des paiements ── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Historique des paiements</Text>
        {historique.length === 0 ? (
          <Text style={styles.empty}>Aucune demande envoyée</Text>
        ) : (
          historique.map(p => (
            <View key={p.id} style={styles.historiqueItem}>
              <View style={styles.histoHeader}>
                <Text style={styles.histoMontant}>{format(p.montant)}</Text>
                <Text style={[
                  styles.histoStatut,
                  { color: p.statut === 'valide' ? COLORS.primary : p.statut === 'rejete' ? COLORS.danger : COLORS.warning },
                ]}>
                  {p.statut === 'valide' ? 'Validé' : p.statut === 'rejete' ? 'Rejeté' : 'En attente'}
                </Text>
              </View>
              <Text style={styles.histoInfo}>{p.nb_mois} mois · {p.moyen_paiement}</Text>
              <Text style={styles.histoInfo}>Soumis le : {formatDateTime(p.created_at)}</Text>
              {p.motif_rejet && (
                <Text style={styles.rejetMotif}>Motif : {p.motif_rejet}</Text>
              )}
            </View>
          ))
        )}
      </View>

      {/* ── Modal de demande de paiement ── */}
      <Modal visible={showPaiement} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Nouveau paiement</Text>

              {/* Moyen de paiement */}
              <Text style={styles.modalLabel}>Moyen de paiement</Text>
              <View style={styles.moyensRow}>
                {infosPaiement?.moyens?.map((m: any) => (
                  <TouchableOpacity
                    key={m.code}
                    style={[styles.moyenBtn, moyen === m.code && styles.moyenBtnActive]}
                    onPress={() => setMoyen(m.code)}
                  >
                    <Text style={[styles.moyenText, moyen === m.code && { color: '#fff' }]}>
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Nombre de mois */}
              <Text style={styles.modalLabel}>Nombre de mois</Text>
              <View style={styles.moisRow}>
                {[1, 3, 6, 12].map(m => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.moisBtn, nbMois === m && styles.moisBtnActive]}
                    onPress={() => setNbMois(m)}
                  >
                    <Text style={[styles.moisText, nbMois === m && { color: '#fff' }]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Référence transaction */}
              <TextInput
                style={styles.input}
                placeholder="Référence de transaction (optionnel)"
                value={reference}
                onChangeText={setReference}
              />

              {/* Capture */}
              <TouchableOpacity style={styles.captureBtn} onPress={pickImage}>
                <Ionicons name="camera-outline" size={20} color={COLORS.primary} />
                <Text style={styles.captureText}>
                  {captureFile ? captureFile.name : "Joindre une capture d'écran"}
                </Text>
              </TouchableOpacity>

              <TextInput
                style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
                placeholder="Notes (optionnel)"
                value={notes}
                onChangeText={setNotes}
                multiline
              />

              <View style={styles.modalBtns}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowPaiement(false)}>
                  <Text style={{ color: COLORS.secondary }}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.submitBtn, soumettre && styles.disabledBtn]}
                  onPress={handleSoumettrePaiement}
                  disabled={soumettre}
                >
                  {soumettre
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Text style={{ color: '#fff', fontWeight: '600' }}>Envoyer la demande</Text>
                  }
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: COLORS.background },
  centered:   { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:     {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  title:      { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.secondary, textAlign: 'center' },
  card:       { backgroundColor: '#fff', margin: 12, borderRadius: 12, padding: 16, elevation: 1 },
  cardTitle:  { fontSize: 16, fontWeight: '700', color: COLORS.secondary, marginBottom: 10 },
  statutRow:  { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  statutDot:  { width: 10, height: 10, borderRadius: 5 },
  statutText: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  info:       { fontSize: 14, color: COLORS.gray, marginBottom: 4, lineHeight: 20 },
  renewBtn:   {
    backgroundColor: COLORS.primary, marginHorizontal: 12, marginVertical: 8,
    padding: 14, borderRadius: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  renewBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  empty:        { textAlign: 'center', color: COLORS.gray, padding: 12 },
  historiqueItem: { borderBottomWidth: 1, borderBottomColor: COLORS.border, paddingVertical: 8 },
  histoHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  histoMontant:   { fontWeight: 'bold', color: COLORS.secondary },
  histoStatut:    { fontSize: 12, fontWeight: '600' },
  histoInfo:      { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  rejetMotif:     { fontSize: 11, color: COLORS.danger, marginTop: 2 },
  modalOverlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent:   {
    backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, minHeight: 400,
  },
  modalTitle:   { fontSize: 20, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 16 },
  modalLabel:   { fontSize: 14, fontWeight: '600', color: COLORS.secondary, marginTop: 12, marginBottom: 4 },
  moyensRow:    { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  moyenBtn:     { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  moyenBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  moyenText:    { fontSize: 13, color: COLORS.secondary },
  moisRow:      { flexDirection: 'row', gap: 12 },
  moisBtn:      { width: 50, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  moisBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  moisText:     { fontSize: 14, fontWeight: '500', color: COLORS.secondary },
  input:        { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 10, marginTop: 12 },
  captureBtn:   {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 8,
    padding: 12, marginTop: 12, justifyContent: 'center',
  },
  captureText:  { color: COLORS.primary },
  modalBtns:    { flexDirection: 'row', gap: 12, marginTop: 20, marginBottom: 10 },
  cancelBtn:    { flex: 1, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  submitBtn:    { flex: 2, backgroundColor: COLORS.primary, borderRadius: 8, padding: 12, alignItems: 'center' },
  disabledBtn:  { opacity: 0.6 },
});
