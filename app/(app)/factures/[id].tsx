//app/(app)/factures/[id].tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Linking, Share, Platform,
  BackHandler,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { factureService } from '../../../src/services/factureService';
import { Facture } from '../../../src/types';
import { formatDate, formatDateTime } from '../../../src/utils/formatters';
import { StatutBadge } from '../../../src/components/shared/StatutBadge';
import { COLORS } from '../../../src/constants/colors';
import { parseId } from '../../../src/utils/parseId';
import { useDevise } from '../../../src/context/DeviseContext';
import { FileViewer } from '../../../src/components/shared/FileViewer';
import { useNavigationHistory } from '../../../src/context/NavigationHistoryContext';
import { usePrintTicket } from '../../../src/hooks/usePrintTicket';   // ← NOUVEAU

export default function FactureDetailScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { id } = useLocalSearchParams<{ id: string }>();
  const numericId = parseId(id);
  const { format } = useDevise();
  const { printing, printFromFacture } = usePrintTicket();   // ← NOUVEAU

  const [facture, setFacture] = useState<Facture | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [annuling, setAnnuling] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  useFocusEffect(
  useCallback(() => {
    const onBackPress = () => {
      history.goBack();
      return true; // empêche la navigation par défaut
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove(); // ⬅️ méthode correcte
  }, [history])
);
  
  useEffect(() => {
    if (!numericId) { history.goBack(); return; }
    factureService.getFacture(numericId)
      .then(res => setFacture((res as any)?.data ?? res))
      .catch(() => { Alert.alert('Erreur', 'Facture introuvable'); history.goBack(); })
      .finally(() => setLoading(false));
  }, [numericId]);

  useEffect(() => {
    if (facture?.pdf_url) {
      setFetchingUrl(true);
      factureService.getPdfUrl(facture.pdf_url)
        .then(url => setPdfUrl(url))
        .catch(err => {
          console.error('[FactureDetail] Erreur construction URL PDF', err);
          setPdfUrl(null);
        })
        .finally(() => setFetchingUrl(false));
    } else {
      setPdfUrl(null);
    }
  }, [facture?.pdf_url]);

  

  const handleGenererPdf = async () => {
    if (!numericId) return;
    setGeneratingPdf(true);
    try {
      const res = await factureService.genererPdf(numericId);
      const data = (res as any)?.data ?? res;
      setFacture(prev => prev ? { ...prev, pdf_url: data.pdf_url } : prev);
      Alert.alert('✅ PDF généré', 'Le PDF est maintenant disponible.');
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de générer le PDF.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleOpenInApp = () => {
    setShowMenu(false);
    if (pdfUrl) setShowPdf(true);
  };

  const handleOpenInBrowser = () => {
    setShowMenu(false);
    if (pdfUrl) Linking.openURL(pdfUrl);
  };

  const handleShare = async () => {
    setShowMenu(false);
    if (!pdfUrl) return;
    try {
      await Share.share({
        title: `Facture ${facture?.code}`,
        url: pdfUrl,
        message: `Facture ${facture?.code} du ${formatDate(facture?.date_facture)}`,
      });
    } catch (error) {
      console.error(error);
    }
  };

  const handlePdfAction = () => {
    if (!pdfUrl) {
      handleGenererPdf();
      return;
    }
    setShowMenu(true);
  };

  const isPdfReady = !fetchingUrl && pdfUrl;

  const handleAnnuler = async () => {
    Alert.alert(
      'Annuler la facture',
      'Êtes-vous sûr de vouloir annuler cette facture ? Cette action est irréversible.',
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Oui, annuler',
          style: 'destructive',
          onPress: async () => {
            setAnnuling(true);
            try {
              await factureService.updateFacture(numericId!, { statut: 'annulee' });
              setFacture(prev => prev ? { ...prev, statut: 'annulee' } : prev);
              Alert.alert('✅ Facture annulée', 'La facture a été annulée avec succès.');
            } catch (e: any) {
              Alert.alert('Erreur', e.response?.data?.detail || 'Impossible d\'annuler la facture.');
            } finally {
              setAnnuling(false);
            }
          },
        },
      ]
    );
  };

  if (loading || !facture) return (
    <View style={fd.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  const annee = new Date(facture.date_facture).getFullYear();
  const typeLabelMap: Record<string, string> = { vente: 'FACTURE', avoir: 'AVOIR', proforma: 'PROFORMA' };
  const typeLabel = typeLabelMap[facture.type_facture] ?? facture.type_facture.toUpperCase();

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Header avec bouton PDF + bouton impression */}
      <View style={fd.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={fd.headerCenter}>
          <Text style={fd.code}>{facture.code}</Text>
          <StatutBadge statut={facture.statut} size="small" />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {/* Bouton PDF */}
          <TouchableOpacity
            onPress={handlePdfAction}
            disabled={generatingPdf || fetchingUrl}
          >
            {generatingPdf || fetchingUrl
              ? <ActivityIndicator size="small" color={COLORS.primary} />
              : <Ionicons
                  name={isPdfReady ? 'document-text' : 'document-text-outline'}
                  size={24}
                  color={isPdfReady ? COLORS.primary : COLORS.gray}
                />
            }
          </TouchableOpacity>
          {/* NOUVEAU : Bouton impression ticket */}
          <TouchableOpacity
            onPress={() => printFromFacture(facture.id)}
            disabled={printing}
          >
            {printing
              ? <ActivityIndicator size="small" color={COLORS.primary} />
              : <Ionicons name="print-outline" size={24} color={COLORS.primary} />
            }
          </TouchableOpacity>
        </View>
      </View>

      {/* Menu contextuel PDF */}
      {showMenu && (
        <View style={fd.menuOverlay}>
          <TouchableOpacity style={fd.menuBackdrop} onPress={() => setShowMenu(false)} />
          <View style={fd.menuContainer}>
            <TouchableOpacity style={fd.menuItem} onPress={handleOpenInApp}>
              <Ionicons name="eye-outline" size={22} color={COLORS.primary} />
              <Text style={fd.menuText}>Ouvrir dans l'application</Text>
            </TouchableOpacity>
            <TouchableOpacity style={fd.menuItem} onPress={handleOpenInBrowser}>
              <Ionicons name="open-outline" size={22} color={COLORS.info} />
              <Text style={fd.menuText}>Ouvrir dans le navigateur</Text>
            </TouchableOpacity>
            <TouchableOpacity style={fd.menuItem} onPress={handleShare}>
              <Ionicons name="share-outline" size={22} color={COLORS.success} />
              <Text style={fd.menuText}>Partager / Imprimer</Text>
            </TouchableOpacity>
            <TouchableOpacity style={fd.menuCancel} onPress={() => setShowMenu(false)}>
              <Text style={fd.menuCancelText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView contentContainerStyle={fd.body}>
        <View style={fd.typeCard}>
          <Text style={fd.typeLabel}>{typeLabel}</Text>
          <Text style={fd.typeNum}>N° {facture.numero_facture}/{annee}</Text>
          <Text style={fd.typeDate}>{formatDateTime(facture.date_facture)}</Text>
          {facture.date_echeance && (
            <Text style={fd.typeEcheance}>Échéance : {formatDate(facture.date_echeance)}</Text>
          )}
        </View>

        <View style={fd.card}>
          <Text style={fd.cardTitle}>Détail des montants</Text>
          {facture.montant_remise > 0 && (
            <View style={fd.montantRow}>
              <Text style={fd.montantLabel}>Remise</Text>
              <Text style={[fd.montantVal, { color: COLORS.danger }]}>- {format(facture.montant_remise)}</Text>
            </View>
          )}
          <View style={fd.montantRow}>
            <Text style={fd.montantLabel}>Montant HT</Text>
            <Text style={fd.montantVal}>{format(facture.montant_ht)}</Text>
          </View>
          {facture.taux_tva > 0 && (
            <View style={fd.montantRow}>
              <Text style={fd.montantLabel}>TVA ({facture.taux_tva}%)</Text>
              <Text style={fd.montantVal}>{format(facture.montant_tva)}</Text>
            </View>
          )}
          <View style={fd.montantTotalRow}>
            <Text style={fd.totalLabel}>TOTAL TTC</Text>
            <Text style={fd.totalVal}>{format(facture.montant_ttc)}</Text>
          </View>
        </View>

        <View style={fd.card}>
          <Text style={fd.cardTitle}>Références</Text>
          {facture.id_vente && (
            <TouchableOpacity style={fd.refRow} onPress={() => history.push(`/(app)/ventes/${facture.id_vente}`)}>
              <Ionicons name="cart-outline" size={16} color={COLORS.gray} />
              <Text style={fd.refText}>Vente #{facture.id_vente}</Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.gray} />
            </TouchableOpacity>
          )}
          {facture.id_client && (
            <View style={fd.refRow}>
              <Ionicons name="person-outline" size={16} color={COLORS.gray} />
              <Text style={fd.refText}>Client #{facture.id_client}</Text>
            </View>
          )}
        </View>

        {!isPdfReady && (
          <View style={fd.pdfAbsent}>
            <Ionicons name="document-text-outline" size={40} color={COLORS.grayLight} />
            <Text style={fd.pdfAbsentTitle}>PDF non généré</Text>
            <Text style={fd.pdfAbsentSub}>Appuyez sur l'icône document pour générer le PDF.</Text>
          </View>
        )}

        {facture.statut !== 'annulee' && (
          <TouchableOpacity style={fd.annulerBtn} onPress={handleAnnuler} disabled={annuling}>
            {annuling ? <ActivityIndicator color={COLORS.danger} size="small" /> : (
              <>
                <Ionicons name="close-circle-outline" size={18} color={COLORS.danger} />
                <Text style={fd.annulerText}>Annuler la facture</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>

      <FileViewer uri={pdfUrl || ''} type="pdf" visible={showPdf} onClose={() => setShowPdf(false)} />
    </View>
  );
}

const fd = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerCenter: { alignItems: 'center', gap: 4 },
  code: { fontSize: 15, fontWeight: '700', color: COLORS.secondary },
  body: { padding: 16, paddingBottom: 40 },
  typeCard: { backgroundColor: '#fff', borderRadius: 12, padding: 20, alignItems: 'center', marginBottom: 10, elevation: 2 },
  typeLabel: { fontSize: 11, fontWeight: '700', color: COLORS.gray, letterSpacing: 2 },
  typeNum: { fontSize: 26, fontWeight: 'bold', color: COLORS.secondary, marginTop: 6 },
  typeDate: { fontSize: 13, color: COLORS.gray, marginTop: 4 },
  typeEcheance: { fontSize: 12, color: COLORS.warning, marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10, elevation: 1 },
  cardTitle: { fontSize: 12, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 },
  montantRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  montantLabel: { fontSize: 14, color: COLORS.gray },
  montantVal: { fontSize: 14, color: COLORS.secondary, fontWeight: '500' },
  montantTotalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 12, marginTop: 4 },
  totalLabel: { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  totalVal: { fontSize: 22, fontWeight: 'bold', color: COLORS.primary },
  refRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  refText: { flex: 1, fontSize: 14, color: COLORS.secondary },
  pdfAbsent: { backgroundColor: '#fff', borderRadius: 12, padding: 20, alignItems: 'center', gap: 8, marginBottom: 12, elevation: 1 },
  pdfAbsentTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  pdfAbsentSub: { fontSize: 13, color: COLORS.gray, textAlign: 'center', lineHeight: 18 },
  annulerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderColor: COLORS.danger, borderRadius: 12, padding: 14, marginBottom: 10 },
  annulerText: { color: COLORS.danger, fontSize: 14, fontWeight: '600' },
  menuOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  menuBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  menuContainer: { backgroundColor: '#fff', borderRadius: 16, width: '80%', paddingVertical: 12, elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20, gap: 12 },
  menuText: { fontSize: 16, color: COLORS.secondary },
  menuCancel: { marginTop: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: COLORS.border, alignItems: 'center' },
  menuCancelText: { fontSize: 16, color: COLORS.danger, fontWeight: '600' },
});