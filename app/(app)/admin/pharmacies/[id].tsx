// app/(app)/admin/pharmacies/[id].tsx
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput, Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminService } from '../../../../src/services/adminService';
import { abonnementService } from '../../../../src/services/abonnementService';
import { useDevise } from '../../../../src/context/DeviseContext';
import { COLORS } from '../../../../src/constants/colors';
import { formatDate } from '../../../../src/utils/formatters';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function AdminPharmacieDetailScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { id } = useLocalSearchParams<{ id: string }>();
  const pharmacieId = parseInt(id, 10);
  const { format } = useDevise();

  const [pharmacie, setPharmacie] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [modalNotes, setModalNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [updating, setUpdating] = useState(false);

  const load = async () => {
    try {
      const res = await adminService.getPharmacie(pharmacieId);
      setPharmacie((res as any)?.data ?? res);
      setNotes((res as any)?.data?.abonnement?.notes_admin ?? '');
    } catch (error) {
      Alert.alert('Erreur', 'Pharmacie introuvable');
      history.goBack();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const suspendre = async () => {
    Alert.alert('Suspendre l’abonnement', 'Cette pharmacie ne pourra plus accéder à l’application. Confirmer ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Suspendre', style: 'destructive',
        onPress: async () => {
          try {
            await abonnementService.suspendreAbonnement(pharmacieId);
            load();
          } catch (e) { Alert.alert('Erreur', 'Impossible de suspendre'); }
        },
      },
    ]);
  };

  const reactiver = async () => {
    try {
      await abonnementService.reactiverAbonnement(pharmacieId);
      load();
    } catch (e) { Alert.alert('Erreur', 'Impossible de réactiver'); }
  };

  const updateNotes = async () => {
    setUpdating(true);
    try {
      await abonnementService.updateNotesAbonnement(pharmacieId, notes);
      setModalNotes(false);
      Alert.alert('Notes mises à jour');
    } catch (e) { Alert.alert('Erreur', 'Impossible de sauvegarder'); }
    finally { setUpdating(false); }
  };

  if (loading || !pharmacie) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const abo = pharmacie.abonnement || {};

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>{pharmacie.nom}</Text>
        <TouchableOpacity onPress={() => setModalNotes(true)}>
          <Ionicons name="create-outline" size={22} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* Infos pharmacie */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Informations</Text>
        <Text style={styles.info}>Email : {pharmacie.email}</Text>
        <Text style={styles.info}>Téléphone : {pharmacie.telephone || '—'}</Text>
        <Text style={styles.info}>Adresse : {pharmacie.adresse || '—'}</Text>
        <Text style={styles.info}>Devise : {pharmacie.devise || 'MGA'}</Text>
        <Text style={styles.info}>Créée le : {formatDate(pharmacie.date_creation)}</Text>
      </View>

      {/* Abonnement */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Abonnement</Text>
        <View style={styles.statutRow}>
          <View style={[styles.statutDot, { backgroundColor: abo.actif ? COLORS.primary : COLORS.danger }]} />
          <Text style={styles.statutText}>{abo.statut === 'actif' ? 'Actif' : abo.statut === 'essai' ? 'Essai' : abo.statut === 'expire' ? 'Expiré' : 'Suspendu'}</Text>
        </View>
        <Text style={styles.info}>Début : {abo.date_debut ? formatDate(abo.date_debut) : '—'}</Text>
        <Text style={styles.info}>Fin : {abo.date_fin ? formatDate(abo.date_fin) : '—'}</Text>
        <Text style={styles.info}>Jours restants : {abo.jours_restants ?? 0}</Text>
        <Text style={styles.info}>Prix mensuel : {format(abo.prix_mensuel)}</Text>
        {abo.notes_admin && <Text style={styles.info}>Notes : {abo.notes_admin}</Text>}

        <View style={styles.actionsRow}>
          {abo.statut !== 'suspendu' && (
            <TouchableOpacity style={[styles.btn, styles.btnDanger]} onPress={suspendre}>
              <Ionicons name="pause-circle-outline" size={18} color="#fff" />
              <Text style={styles.btnText}>Suspendre</Text>
            </TouchableOpacity>
          )}
          {abo.statut === 'suspendu' && (
            <TouchableOpacity style={[styles.btn, styles.btnSuccess]} onPress={reactiver}>
              <Ionicons name="play-circle-outline" size={18} color="#fff" />
              <Text style={styles.btnText}>Réactiver</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Employés */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Employés ({pharmacie.employes?.length ?? 0})</Text>
        {pharmacie.employes?.map((emp: any) => (
          <View key={emp.id} style={styles.employeRow}>
            <Text style={styles.employeNom}>{emp.nom}</Text>
            <Text style={styles.employeRole}>{emp.role}</Text>
            <Text style={[styles.employeStatus, { color: emp.est_actif ? COLORS.primary : COLORS.danger }]}>
              {emp.est_actif ? 'Actif' : 'Inactif'}
            </Text>
          </View>
        ))}
      </View>

      {/* Modal notes */}
      <Modal visible={modalNotes} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Notes internes</Text>
            <TextInput style={[styles.input, { height: 100, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} multiline />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalNotes(false)}>
                <Text>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={updateNotes} disabled={updating}>
                {updating ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff' }}>Enregistrer</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.secondary, textAlign: 'center' },
  card: { backgroundColor: '#fff', margin: 12, borderRadius: 12, padding: 16, elevation: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary, marginBottom: 10 },
  info: { fontSize: 14, color: COLORS.gray, marginBottom: 4 },
  statutRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  statutDot: { width: 10, height: 10, borderRadius: 5 },
  statutText: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, borderRadius: 8, flex: 1 },
  btnDanger: { backgroundColor: COLORS.danger },
  btnSuccess: { backgroundColor: COLORS.primary },
  btnText: { color: '#fff', fontWeight: '600' },
  employeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  employeNom: { fontSize: 14, fontWeight: '500', color: COLORS.secondary, flex: 1 },
  employeRole: { fontSize: 12, color: COLORS.gray, marginHorizontal: 8 },
  employeStatus: { fontSize: 12, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 20, width: '85%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 12 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 12, fontSize: 14, marginBottom: 16 },
  modalBtns: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  saveBtn: { flex: 1, padding: 10, borderRadius: 8, backgroundColor: COLORS.primary, alignItems: 'center' },
});