import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Modal, TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { venteService }   from '../../../src/services/venteService';
import { factureService } from '../../../src/services/factureService';
import { Vente, DetailVente, Paiement } from '../../../src/types';
import { formatDateTime } from '../../../src/utils/formatters';
import { StatutBadge }    from '../../../src/components/shared/StatutBadge';
import { COLORS }         from '../../../src/constants/colors';
import { useAuth }        from '../../../src/context/AuthContext';
import { ROLES }          from '../../../src/constants/roles';
import { parseId }        from '../../../src/utils/parseId';
import { useDevise }      from '../../../src/context/DeviseContext';
import { usePrintTicket } from '../../../src/hooks/usePrintTicket';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function VenteDetailScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { id } = useLocalSearchParams<{ id: string }>();
  const numericId  = parseId(id);
  const { user }   = useAuth();
  const { format } = useDevise();
  const { printing, printFromVente } = usePrintTicket();

  const [vente,    setVente]    = useState<Vente | null>(null);
  const [details,  setDetails]  = useState<DetailVente[]>([]);
  const [paiements,setPaiements]= useState<Paiement[]>([]);
  const [loading,  setLoading]  = useState(true);

  const [showPaiModal,       setShowPaiModal]       = useState(false);
  const [montant,            setMontant]            = useState('');
  const [moyen,              setMoyen]              = useState('espèces');
  const [paying,             setPaying]             = useState(false);
  const [generatingFacture,  setGeneratingFacture]  = useState(false);

  const load = async () => {
    try {
      const res = await venteService.getVente(numericId!);
      setVente(res.data.vente);
      setDetails(res.data.details   || []);
      setPaiements(res.data.paiements || []);
    } catch {
      Alert.alert('Erreur', 'Vente introuvable');
      history.goBack();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!numericId) { history.goBack(); return; }
    load();
  }, [numericId]);

  const handleValider = async () => {
    Alert.alert('Confirmer', 'Valider cette vente et déduire le stock ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Valider', onPress: async () => {
          try {
            await venteService.validerCommande(numericId!);
            load();
          } catch (e: any) {
            Alert.alert('Erreur', e.response?.data?.detail || 'Erreur');
          }
        },
      },
    ]);
  };

  const handlePayer = async () => {
    if (!montant || parseFloat(montant) <= 0) { Alert.alert('Erreur', 'Montant invalide'); return; }
    setPaying(true);
    try {
      await venteService.payerVente(numericId!, { montant: parseFloat(montant), moyen });
      setShowPaiModal(false);
      setMontant('');
      load();
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur');
    } finally {
      setPaying(false);
    }
  };

  const handleAnnuler = async () => {
    if (!vente) return;
    const lignesSummary = details.map(d =>
      `• ${d.produit_nom || `Produit #${d.id_produit}`} : ${d.quantite} pcs restituées`,
    ).join('\n');
    Alert.alert(
      'Annuler la vente ?',
      `Cette action est irréversible.\n\n✅ Le stock sera automatiquement restitué :\n${lignesSummary}\n\n⚠️  Les paiements encaissés devront être remboursés manuellement.`,
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Oui, annuler',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await venteService.annulerVente(numericId!);
              const updates = res.data?.stock_updates || [];
              const detail  = updates.length > 0
                ? '\n\nStock restitué :\n' + updates.map((u: any) => `• ${u.produit} : +${u.pieces_restituees} pcs`).join('\n')
                : '';
              Alert.alert('Vente annulée', `Le stock a été restitué.${detail}`);
              load();
            } catch (e: any) {
              Alert.alert('Erreur', e.response?.data?.detail || 'Erreur');
            }
          },
        },
      ],
    );
  };

  // ─────────────────────────────────────────────────────────────
  // 1. GÉNÉRATION FACTURE AVEC VÉRIFICATION D'EXISTANCE + REDIRECTION
  // ─────────────────────────────────────────────────────────────
  const handleGenererFacture = async () => {
    if (!vente) return;
    setGeneratingFacture(true);
    try {
      // Vérifier si une facture existe déjà pour cette vente
      // (appel à un endpoint dédié ou filtrer la liste des factures)
      // Ici on utilise factureService.getFactures avec filtre id_vente
      const res = await factureService.getFactures({ id_vente: vente.id });
      const factures = (res as any)?.data ?? res;
      const existante = Array.isArray(factures) && factures.length > 0 ? factures[0] : null;

      if (existante) {
        // Facture déjà existante → rediriger vers sa page
        Alert.alert(
          'Facture déjà générée',
          `Une facture (${existante.code}) existe déjà pour cette vente.`,
          [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Voir la facture', onPress: () => history.push(`/(app)/factures/${existante.id}`) },
          ]
        );
        return;
      }

      // Aucune facture → création
      // (on laisse le backend générer les montants auto)
      const createRes = await factureService.createFacture({
        id_vente:       vente.id,
        id_client:      vente.id_client,
        type_facture:   'vente',
        taux_tva:       0,
        montant_remise: 0,
      });
      const nouvelleFacture = (createRes as any)?.data ?? createRes;
      Alert.alert(
        'Facture générée !',
        `Facture ${nouvelleFacture.code} créée avec succès.`,
        [
          { text: 'Voir la facture', onPress: () => history.push(`/(app)/factures/${nouvelleFacture.id}`) },
          { text: 'Fermer' },
        ]
      );
    } catch (e: any) {
      // Gestion d'erreur 409 (conflit) déjà renvoyée par le backend
      if (e.response?.status === 409) {
        Alert.alert('Info', e.response?.data?.detail || 'Une facture existe déjà pour cette vente.');
      } else {
        Alert.alert('Erreur', e.response?.data?.detail || 'Erreur génération facture');
      }
    } finally {
      setGeneratingFacture(false);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 2. BOUTON "PAYER LE TOTAL" DANS LE MODAL
  // ─────────────────────────────────────────────────────────────
  const setTotalAmount = () => {
    if (vente) {
      setMontant(vente.reste_a_payer.toString());
    }
  };

  const MOYENS = ['espèces', 'carte bancaire', 'mobile money', 'virement', 'chèque'];

  const canPay      = user?.role && [ROLES.CAISSIER, ROLES.PROPRIETAIRE, ROLES.ADMIN, ROLES.VENDEUR].includes(user.role as any);
  const canValidate = user?.role && [ROLES.PROPRIETAIRE, ROLES.ADMIN, ROLES.VENDEUR].includes(user.role as any);
  const canAnnuler  = user?.role && [ROLES.PROPRIETAIRE, ROLES.ADMIN].includes(user.role as any);

  if (loading || !vente) {
    return <View style={vd.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Header identique */}
      <View style={vd.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={vd.headerCenter}>
          <Text style={vd.code}>{vente.code}</Text>
          <StatutBadge statut={vente.statut} />
        </View>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={vd.body}>
        {/* Résumé financier */}
        <View style={vd.finCard}>
          <View style={vd.finRow}>
            <Text style={vd.finLabel}>Total</Text>
            <Text style={vd.finTotal}>{format(vente.total)}</Text>
          </View>
          <View style={vd.divider} />
          <View style={vd.finRow}>
            <Text style={vd.finLabel}>Payé</Text>
            <Text style={[vd.finVal, { color: COLORS.primary }]}>{format(vente.montant_paye)}</Text>
          </View>
          <View style={vd.finRow}>
            <Text style={vd.finLabel}>Reste à payer</Text>
            <Text style={[vd.finVal, { color: vente.reste_a_payer > 0 ? COLORS.danger : COLORS.primary }]}>
              {format(vente.reste_a_payer)}
            </Text>
          </View>
        </View>

        {/* Alerte annulation */}
        {vente.statut === 'annulee' && (
          <View style={vd.annuléeBanner}>
            <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
            <Text style={vd.annuléeText}>Stock restitué automatiquement lors de l'annulation.</Text>
          </View>
        )}

        {/* Infos client & date */}
        <View style={vd.infoCard}>
          <View style={vd.infoRow}>
            <Ionicons name="person-outline" size={16} color={COLORS.gray} />
            <Text style={vd.infoText}>{vente.client_nom || 'Client anonyme'}</Text>
          </View>
          <View style={vd.infoRow}>
            <Ionicons name="calendar-outline" size={16} color={COLORS.gray} />
            <Text style={vd.infoText}>{formatDateTime(vente.date_vente)}</Text>
          </View>
          {vente.moyen_paiement && (
            <View style={vd.infoRow}>
              <Ionicons name="card-outline" size={16} color={COLORS.gray} />
              <Text style={vd.infoText}>{vente.moyen_paiement}</Text>
            </View>
          )}
        </View>

        {/* Articles */}
        <Text style={vd.sectionTitle}>Articles ({details.length})</Text>
        <View style={vd.detailsCard}>
          {details.map((d, i) => (
            <View key={d.id} style={[vd.detailRow, i < details.length - 1 && vd.detailBorder]}>
              <View style={vd.detailLeft}>
                <Text style={vd.detailNom}>{d.produit_nom || `Produit #${d.id_produit}`}</Text>
                <Text style={vd.detailQty}>{d.quantite} pcs × {format(d.prix_unitaire)}</Text>
              </View>
              <Text style={vd.detailTotal}>{format(d.total_ligne)}</Text>
            </View>
          ))}
        </View>

        {/* Paiements */}
        {paiements.length > 0 && (
          <>
            <Text style={vd.sectionTitle}>Paiements ({paiements.length})</Text>
            <View style={vd.detailsCard}>
              {paiements.map((p, i) => (
                <View key={p.id} style={[vd.detailRow, i < paiements.length - 1 && vd.detailBorder]}>
                  <View style={vd.detailLeft}>
                    <Text style={vd.detailNom}>{p.moyen}</Text>
                    <Text style={vd.detailQty}>{formatDateTime(p.date_paiement)}</Text>
                  </View>
                  <Text style={[vd.detailTotal, { color: COLORS.primary }]}>{format(p.montant)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Actions */}
        {vente.statut !== 'annulee' && (
          <>
            <Text style={vd.sectionTitle}>Actions</Text>
            <View style={vd.actionsGrid}>
              {vente.statut === 'brouillon' && canValidate && (
                <TouchableOpacity style={[vd.actionBtn, { backgroundColor: COLORS.primary }]} onPress={handleValider}>
                  <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                  <Text style={[vd.actionBtnText, { color: '#fff' }]}>Valider la vente</Text>
                </TouchableOpacity>
              )}

              {vente.statut === 'confirmee' && vente.reste_a_payer > 0 && canPay && (
                <TouchableOpacity style={[vd.actionBtn, { backgroundColor: COLORS.info }]} onPress={() => setShowPaiModal(true)}>
                  <Ionicons name="cash-outline" size={20} color="#fff" />
                  <Text style={[vd.actionBtnText, { color: '#fff' }]}>Enregistrer paiement</Text>
                </TouchableOpacity>
              )}

              {vente.statut === 'payee' && (
                <>
                  <TouchableOpacity
                    style={[vd.actionBtn, { borderWidth: 1, borderColor: COLORS.primary }]}
                    onPress={handleGenererFacture}
                    disabled={generatingFacture}
                  >
                    {generatingFacture
                      ? <ActivityIndicator color={COLORS.primary} size="small" />
                      : <Ionicons name="receipt-outline" size={20} color={COLORS.primary} />
                    }
                    <Text style={[vd.actionBtnText, { color: COLORS.primary }]}>Générer facture</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[vd.actionBtn, { borderWidth: 1, borderColor: COLORS.primary }]}
                    onPress={() => printFromVente(vente.id)}
                    disabled={printing}
                  >
                    {printing
                      ? <ActivityIndicator color={COLORS.primary} size="small" />
                      : <Ionicons name="print-outline" size={20} color={COLORS.primary} />
                    }
                    <Text style={[vd.actionBtnText, { color: COLORS.primary }]}>Imprimer ticket</Text>
                  </TouchableOpacity>
                </>
              )}

              {['confirmee', 'payee'].includes(vente.statut) && canAnnuler && (
                <TouchableOpacity
                  style={[vd.actionBtn, { borderWidth: 1, borderColor: COLORS.danger }]}
                  onPress={handleAnnuler}
                >
                  <Ionicons name="close-circle-outline" size={20} color={COLORS.danger} />
                  <Text style={[vd.actionBtnText, { color: COLORS.danger }]}>Annuler la vente</Text>
                </TouchableOpacity>
              )}

              {vente.statut === 'brouillon' && (
                <View style={vd.infoBanner}>
                  <Ionicons name="information-circle-outline" size={16} color={COLORS.info} />
                  <Text style={vd.infoText2}>Brouillon — aucun stock déduit. Supprimez ou validez.</Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Modal de paiement AVEC bouton "Payer le total" */}
      <Modal visible={showPaiModal} animationType="slide" transparent>
        <View style={vd.modalOverlay}>
          <View style={vd.modalContent}>
            <Text style={vd.modalTitle}>Enregistrer un paiement</Text>
            <Text style={vd.modalSubtitle}>
              Reste à payer :{' '}
              <Text style={{ color: COLORS.danger, fontWeight: '700' }}>
                {format(vente.reste_a_payer)}
              </Text>
            </Text>

            <TextInput
              style={vd.modalInput}
              placeholder="Montant"
              value={montant}
              onChangeText={setMontant}
              keyboardType="decimal-pad"
              autoFocus
            />

            {/* ✅ BOUTON "PAYER LE TOTAL" */}
            <TouchableOpacity
              style={vd.totalButton}
              onPress={setTotalAmount}
            >
              <Text style={vd.totalButtonText}>Payer le total</Text>
            </TouchableOpacity>

            <Text style={vd.moyenLabel}>Moyen de paiement</Text>
            <View style={vd.moyensList}>
              {MOYENS.map(m => (
                <TouchableOpacity
                  key={m}
                  style={[vd.moyenChip, moyen === m && vd.moyenChipActive]}
                  onPress={() => setMoyen(m)}
                >
                  <Text style={[vd.moyenChipText, moyen === m && { color: '#fff' }]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={vd.modalBtns}>
              <TouchableOpacity style={vd.cancelBtn} onPress={() => setShowPaiModal(false)}>
                <Text style={{ color: COLORS.gray, fontSize: 15 }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={vd.payBtn} onPress={handlePayer} disabled={paying}>
                {paying
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>Confirmer</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─────────── Styles ───────────
const vd = StyleSheet.create({
  centered:     { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerCenter: { alignItems: 'center', gap: 4 },
  code:         { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  body:         { padding: 16 },
  finCard:      { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, elevation: 2 },
  finRow:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  finLabel:     { fontSize: 14, color: COLORS.gray },
  finTotal:     { fontSize: 24, fontWeight: 'bold', color: COLORS.secondary },
  finVal:       { fontSize: 16, fontWeight: '700' },
  divider:      { height: 1, backgroundColor: COLORS.grayLight, marginVertical: 4 },
  annuléeBanner:{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.primaryLight, borderRadius: 8, padding: 10, marginBottom: 10 },
  annuléeText:  { flex: 1, fontSize: 13, color: COLORS.secondary },
  infoCard:     { backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 12, elevation: 1 },
  infoRow:      { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  infoText:     { fontSize: 14, color: COLORS.secondary },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginTop: 4 },
  detailsCard:  { backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden', marginBottom: 12, elevation: 1 },
  detailRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 },
  detailBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  detailLeft:   { flex: 1 },
  detailNom:    { fontSize: 14, fontWeight: '500', color: COLORS.secondary },
  detailQty:    { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  detailTotal:  { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  actionsGrid:  { gap: 10, marginBottom: 30 },
  actionBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: 10, gap: 8, backgroundColor: '#fff' },
  actionBtnText:{ fontSize: 15, fontWeight: '600' },
  infoBanner:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ebf5fb', borderRadius: 8, padding: 10 },
  infoText2:    { flex: 1, fontSize: 13, color: COLORS.info },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalTitle:   { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 4 },
  modalSubtitle:{ fontSize: 14, color: COLORS.gray, marginBottom: 16 },
  modalInput:   { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 12, fontSize: 20, fontWeight: '600', color: COLORS.secondary, marginBottom: 12, textAlign: 'center' },
  totalButton:  { backgroundColor: COLORS.primaryLight, paddingVertical: 10, borderRadius: 8, marginBottom: 16, alignItems: 'center' },
  totalButtonText: { color: COLORS.primary, fontWeight: '600' },
  moyenLabel:   { fontSize: 13, color: COLORS.gray, marginBottom: 8 },
  moyensList:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  moyenChip:    { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  moyenChipActive:{ backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  moyenChipText:{ fontSize: 13, color: COLORS.gray },
  modalBtns:    { flexDirection: 'row', gap: 10 },
  cancelBtn:    { flex: 1, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  payBtn:       { flex: 1, padding: 14, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: 'center' },
});