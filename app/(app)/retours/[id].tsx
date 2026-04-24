
// app/(app)/retours/[id].tsx  — Détail + traitement
// ───────────────────────────────────���─────────
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput, Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { retourService } from '../../../src/services/retourService';
import { Retour } from '../../../src/types';
import { formatCurrency, formatDateTime } from '../../../src/utils/formatters';
import { StatutBadge } from '../../../src/components/shared/StatutBadge';
import { COLORS } from '../../../src/constants/colors';
import { parseId } from '@/src/utils/parseId';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';
 
export default function RetourDetailScreen() {
  const router = useRouter();
 // const { goBack } = useBackNavigation('/(app)/retours');
  const { id } = useLocalSearchParams<{ id: string }>();
  const numericId = parseId(id);  // null si invalide
  const [retour, setRetour] = useState<Retour | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTraitModal, setShowTraitModal] = useState(false);
  const [traitForm, setTraitForm] = useState({
    statut: 'approuve',
    montant_rembourse: '',
    moyen_remboursement: 'espèces',
    restock_effectue: false,
    notes: '',
  });
  const [saving, setSaving] = useState(false);
 
  const load = async () => {
    try {
      const res = await retourService.getRetour(Number(id));
      setRetour(res.data);
      setTraitForm(f => ({ ...f, montant_rembourse: String(res.data.montant_total) }));
    } catch {
      Alert.alert('Erreur', 'Retour introuvable');
      router.back();
    } finally {
      setLoading(false);
    }
  };
 
  useEffect(() => {
  if (!numericId) { router.back(); return; }
  load();
}, [numericId]);
 
  const handleTraiter = async () => {
    setSaving(true);
    try {
      await retourService.traiterRetour(Number(id), {
        statut: traitForm.statut,
        montant_rembourse: parseFloat(traitForm.montant_rembourse) || 0,
        moyen_remboursement: traitForm.moyen_remboursement,
        restock_effectue: traitForm.restock_effectue,
        notes: traitForm.notes,
      });
      setShowTraitModal(false);
      load();
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur traitement');
    } finally {
      setSaving(false);
    }
  };
 
  if (loading || !retour) {
    return <View style={rd.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }
 
  const STATUTS_TRAIT = ['approuve', 'rejete', 'rembourse'];
  const MOYENS_RMB = ['espèces', 'virement', 'avoir', 'carte'];
 
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <View style={rd.header}>
        <TouchableOpacity onPress={router.back}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={rd.headerCenter}>
          <Text style={rd.code}>{retour.code}</Text>
          <StatutBadge statut={retour.statut} />
        </View>
        <View style={{ width: 24 }} />
      </View>
 
      <ScrollView contentContainerStyle={rd.body}>
        {/* Résumé */}
        <View style={rd.summaryCard}>
          <View style={rd.summaryRow}>
            <Text style={rd.summaryLabel}>Montant total</Text>
            <Text style={rd.summaryValue}>{formatCurrency(retour.montant_total)}</Text>
          </View>
          {retour.montant_rembourse > 0 && (
            <View style={rd.summaryRow}>
              <Text style={rd.summaryLabel}>Remboursé</Text>
              <Text style={[rd.summaryValue, { color: COLORS.primary }]}>
                {formatCurrency(retour.montant_rembourse)}
              </Text>
            </View>
          )}
          <View style={rd.divider} />
          <View style={rd.summaryRow}>
            <Text style={rd.summaryLabel}>Date retour</Text>
            <Text style={rd.summaryDate}>{formatDateTime(retour.date_retour)}</Text>
          </View>
        </View>
 
        {/* Infos */}
        <View style={rd.infoCard}>
          <View style={rd.infoRow}>
            <Ionicons name="return-down-back-outline" size={16} color={COLORS.gray} />
            <Text style={rd.infoText}>Type: {retour.type_retour.replace(/_/g, ' ')}</Text>
          </View>
          <View style={rd.infoRow}>
            <Ionicons name="chatbubble-outline" size={16} color={COLORS.gray} />
            <Text style={rd.infoText}>Motif: {retour.motif}</Text>
          </View>
          {retour.id_vente && (
            <View style={rd.infoRow}>
              <Ionicons name="receipt-outline" size={16} color={COLORS.gray} />
              <Text style={rd.infoText}>Vente associée: #{retour.id_vente}</Text>
            </View>
          )}
        </View>
 
        {/* Lignes */}
        <Text style={rd.sectionTitle}>Produits retournés ({retour.lignes.length})</Text>
        <View style={rd.lignesCard}>
          {retour.lignes.map((ligne, i) => (
            <View key={ligne.id} style={[rd.ligneRow, i < retour.lignes.length - 1 && rd.ligneBorder]}>
              <View style={rd.ligneLeft}>
                <Text style={rd.ligneNom}>{ligne.produit_nom || `Produit #${ligne.id_produit}`}</Text>
                <View style={rd.etatPill}>
                  <Text style={rd.etatText}>{ligne.etat_produit}</Text>
                </View>
              </View>
              <View style={rd.ligneRight}>
                <Text style={rd.ligneQty}>{ligne.quantite} × {formatCurrency(ligne.prix_unitaire)}</Text>
                <Text style={rd.ligneTotal}>{formatCurrency(ligne.total_ligne)}</Text>
              </View>
            </View>
          ))}
        </View>
 
        {/* Bouton traitement */}
        {retour.statut === 'en_attente' && (
          <TouchableOpacity style={rd.traitBtn} onPress={() => setShowTraitModal(true)}>
            <Ionicons name="checkmark-done-circle-outline" size={20} color="#fff" />
            <Text style={rd.traitBtnText}>Traiter ce retour</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
 
      {/* Modal traitement */}
      <Modal visible={showTraitModal} animationType="slide" transparent>
        <View style={rd.modalOverlay}>
          <ScrollView>
            <View style={rd.modalContent}>
              <Text style={rd.modalTitle}>Traiter le retour</Text>
 
              <Text style={rd.label}>Décision</Text>
              <View style={rd.choiceRow}>
                {STATUTS_TRAIT.map(s => (
                  <TouchableOpacity key={s}
                    style={[rd.choiceChip, traitForm.statut === s && rd.choiceChipActive]}
                    onPress={() => setTraitForm(f => ({ ...f, statut: s }))}>
                    <Text style={[rd.choiceText, traitForm.statut === s && { color: '#fff' }]}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
 
              {traitForm.statut !== 'rejete' && (
                <>
                  <Text style={rd.label}>Montant à rembourser</Text>
                  <TextInput style={rd.input} placeholder="Montant"
                    value={traitForm.montant_rembourse}
                    onChangeText={v => setTraitForm(f => ({ ...f, montant_rembourse: v }))}
                    keyboardType="decimal-pad" />
 
                  <Text style={rd.label}>Moyen de remboursement</Text>
                  <View style={rd.choiceRow}>
                    {MOYENS_RMB.map(m => (
                      <TouchableOpacity key={m}
                        style={[rd.choiceChip, traitForm.moyen_remboursement === m && rd.choiceChipActive]}
                        onPress={() => setTraitForm(f => ({ ...f, moyen_remboursement: m }))}>
                        <Text style={[rd.choiceText, traitForm.moyen_remboursement === m && { color: '#fff' }]}>{m}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
 
                  <TouchableOpacity
                    style={rd.restockRow}
                    onPress={() => setTraitForm(f => ({ ...f, restock_effectue: !f.restock_effectue }))}
                  >
                    <View style={[rd.checkbox, traitForm.restock_effectue && rd.checkboxChecked]}>
                      {traitForm.restock_effectue && <Ionicons name="checkmark" size={14} color="#fff" />}
                    </View>
                    <Text style={rd.restockLabel}>Recréditer le stock (produits en bon état)</Text>
                  </TouchableOpacity>
                </>
              )}
 
              <TextInput style={[rd.input, { height: 70 }]} placeholder="Notes..."
                value={traitForm.notes}
                onChangeText={v => setTraitForm(f => ({ ...f, notes: v }))}
                multiline />
 
              <View style={rd.modalBtns}>
                <TouchableOpacity style={rd.cancelBtn} onPress={() => setShowTraitModal(false)}>
                  <Text style={{ color: COLORS.gray }}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={rd.confirmBtn} onPress={handleTraiter} disabled={saving}>
                  {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff', fontWeight: '600' }}>Confirmer</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
 
const rd = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerCenter: { alignItems: 'center', gap: 4 },
  code: { fontSize: 15, fontWeight: '700', color: COLORS.secondary },
  body: { padding: 16 },
  summaryCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, elevation: 2 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  summaryLabel: { fontSize: 14, color: COLORS.gray },
  summaryValue: { fontSize: 20, fontWeight: 'bold', color: COLORS.secondary },
  summaryDate: { fontSize: 13, color: COLORS.secondary },
  divider: { height: 1, backgroundColor: COLORS.grayLight, marginVertical: 4 },
  infoCard: { backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 12, elevation: 1 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  infoText: { fontSize: 14, color: COLORS.secondary, flex: 1 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  lignesCard: { backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden', marginBottom: 16, elevation: 1 },
  ligneRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 },
  ligneBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  ligneLeft: { flex: 1 },
  ligneNom: { fontSize: 14, fontWeight: '500', color: COLORS.secondary },
  etatPill: { alignSelf: 'flex-start', backgroundColor: COLORS.grayLight, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, marginTop: 4 },
  etatText: { fontSize: 10, color: COLORS.gray },
  ligneRight: { alignItems: 'flex-end' },
  ligneQty: { fontSize: 12, color: COLORS.gray },
  ligneTotal: { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  traitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary, borderRadius: 12, padding: 16, marginBottom: 30 },
  traitBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 44 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 16 },
  label: { fontSize: 13, color: COLORS.gray, marginBottom: 6, marginTop: 12 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  choiceChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  choiceChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  choiceText: { fontSize: 13, color: COLORS.gray },
  restockRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 12 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center' },
  checkboxChecked: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  restockLabel: { fontSize: 14, color: COLORS.secondary, flex: 1 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 11, fontSize: 15, marginBottom: 4 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn: { flex: 1, padding: 13, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  confirmBtn: { flex: 1, padding: 13, borderRadius: 8, backgroundColor: COLORS.primary, alignItems: 'center' },
});
