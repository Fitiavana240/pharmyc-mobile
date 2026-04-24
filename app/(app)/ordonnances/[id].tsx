// app/(app)/ordonnances/[id].tsx  — Détail + dispensation
// ─────────────────────────────────────────────
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ordonnanceService } from '../../../src/services/ordonnanceService';
import { Ordonnance, LigneOrdonnance } from '../../../src/types';
import { formatDate, formatDateTime } from '../../../src/utils/formatters';
import { StatutBadge } from '../../../src/components/shared/StatutBadge';
import { COLORS } from '../../../src/constants/colors';
import { parseId } from '../../../src/utils/parseId';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';
 
export default function OrdonnanceDetailScreen() {
  const router = useRouter();
  //const { router.back } = useBackNavigation('/(app)/ordonnances');
  const { id } = useLocalSearchParams<{ id: string }>();
  const numericId = parseId(id);  // null si invalide
  const [ordonnance, setOrdonnance] = useState<Ordonnance | null>(null);
  const [loading, setLoading] = useState(true);
  const [dispensing, setDispensing] = useState(false);
  // qtes: map ligne.id => quantite a dispenser
  const [qtes, setQtes] = useState<Record<number, string>>({});
 
  const load = async () => {
    try {
      const res = await ordonnanceService.getOrdonnance(Number(id));
      setOrdonnance(res.data);
      // Initialiser les quantités avec le reste à dispenser
      const init: Record<number, string> = {};
      res.data.lignes.forEach((l: LigneOrdonnance) => {
        init[l.id] = String(l.quantite_prescrite - l.quantite_dispensee);
      });
      setQtes(init);
    } catch {
      Alert.alert('Erreur', 'Ordonnance introuvable');
      router.back();
    } finally {
      setLoading(false);
    }
  };
 
  useEffect(() => {
  if (!numericId) { router.back(); return; }
  load();
}, [numericId]);
 
  const handleDispenser = async () => {
    if (!ordonnance) return;
 
    const lignesPayload = ordonnance.lignes
      .filter(l => !l.dispensee && parseInt(qtes[l.id] || '0') > 0)
      .map(l => ({
        id_ligne: l.id,
        quantite_dispensee: parseInt(qtes[l.id] || '0'),
      }));
 
    if (lignesPayload.length === 0) {
      Alert.alert('Info', 'Aucune quantité à dispenser.');
      return;
    }
 
    Alert.alert(
      'Confirmer la dispensation',
      `Dispenser ${lignesPayload.length} médicament(s) ? Le stock sera déduit.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer', onPress: async () => {
            setDispensing(true);
            try {
              await ordonnanceService.dispenserOrdonnance(Number(id), { lignes: lignesPayload });
              Alert.alert('Succès', 'Dispensation enregistrée !');
              load();
            } catch (e: any) {
              Alert.alert('Erreur', e.response?.data?.detail || 'Erreur dispensation');
            } finally {
              setDispensing(false);
            }
          },
        },
      ]
    );
  };
 
  const handleDelete = () => {
    Alert.alert('Supprimer', 'Supprimer cette ordonnance ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive', onPress: async () => {
          await ordonnanceService.deleteOrdonnance(Number(id));
          router.back();
        },
      },
    ]);
  };
 
  if (loading || !ordonnance) {
    return <View style={od.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }
 
  const isExpired = ordonnance.date_expiration && new Date(ordonnance.date_expiration) < new Date();
  const canDispense = !['dispensee', 'annulee'].includes(ordonnance.statut) && !isExpired;
 
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <View style={od.header}>
        <TouchableOpacity onPress={router.back}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={od.headerCenter}>
          <Text style={od.code}>{ordonnance.code}</Text>
          <StatutBadge statut={ordonnance.statut} />
        </View>
        <TouchableOpacity onPress={handleDelete}>
          <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
        </TouchableOpacity>
      </View>
 
      <ScrollView contentContainerStyle={od.body}>
        {/* Alerte expiration */}
        {isExpired && (
          <View style={od.alertBanner}>
            <Ionicons name="warning" size={18} color={COLORS.danger} />
            <Text style={od.alertText}>Cette ordonnance a expiré le {formatDate(ordonnance.date_expiration)}</Text>
          </View>
        )}
 
        {/* Info prescripteur */}
        <View style={od.card}>
          <Text style={od.cardTitle}>Prescripteur</Text>
          <View style={od.infoRow}>
            <Ionicons name="person-circle-outline" size={18} color={COLORS.gray} />
            <Text style={od.infoText}>{ordonnance.medecin_nom || 'Non renseigné'}</Text>
          </View>
          {ordonnance.specialite && (
            <View style={od.infoRow}>
              <Ionicons name="medical-outline" size={18} color={COLORS.gray} />
              <Text style={od.infoText}>{ordonnance.specialite}</Text>
            </View>
          )}
          {ordonnance.medecin_telephone && (
            <View style={od.infoRow}>
              <Ionicons name="call-outline" size={18} color={COLORS.gray} />
              <Text style={od.infoText}>{ordonnance.medecin_telephone}</Text>
            </View>
          )}
        </View>
 
        {/* Info patient */}
        <View style={od.card}>
          <Text style={od.cardTitle}>Patient</Text>
          <View style={od.infoRow}>
            <Ionicons name="person-outline" size={18} color={COLORS.gray} />
            <Text style={od.infoText}>{ordonnance.patient_nom || `Client #${ordonnance.id_client}` || 'Non renseigné'}</Text>
          </View>
          {ordonnance.patient_age && (
            <View style={od.infoRow}>
              <Ionicons name="calendar-outline" size={18} color={COLORS.gray} />
              <Text style={od.infoText}>{ordonnance.patient_age} ans</Text>
            </View>
          )}
          <View style={od.datesRow}>
            <View style={od.dateItem}>
              <Text style={od.dateLabel}>Prescrit le</Text>
              <Text style={od.dateVal}>{formatDate(ordonnance.date_prescription)}</Text>
            </View>
            {ordonnance.date_expiration && (
              <View style={od.dateItem}>
                <Text style={od.dateLabel}>Expire le</Text>
                <Text style={[od.dateVal, isExpired && { color: COLORS.danger }]}>
                  {formatDate(ordonnance.date_expiration)}
                </Text>
              </View>
            )}
            {ordonnance.date_dispensation && (
              <View style={od.dateItem}>
                <Text style={od.dateLabel}>Dispensé le</Text>
                <Text style={od.dateVal}>{formatDateTime(ordonnance.date_dispensation)}</Text>
              </View>
            )}
          </View>
        </View>
 
        {/* Médicaments */}
        <Text style={od.sectionTitle}>
          Médicaments ({ordonnance.lignes.length})
        </Text>
        {ordonnance.lignes.map(ligne => (
          <View key={ligne.id} style={[od.medicCard, ligne.dispensee && od.medicCardDone]}>
            <View style={od.medicHeader}>
              <View style={od.medicLeft}>
                <Text style={od.medicNom}>{ligne.medicament_nom}</Text>
                {ligne.dosage && <Text style={od.medicDosage}>{ligne.dosage}</Text>}
                {ligne.posologie && <Text style={od.medicPosologie}>{ligne.posologie}</Text>}
              </View>
              {ligne.dispensee && (
                <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
              )}
            </View>
            <View style={od.medicQty}>
              <Text style={od.medicQtyText}>
                Prescrit: {ligne.quantite_prescrite} | Dispensé: {ligne.quantite_dispensee}
              </Text>
              {canDispense && !ligne.dispensee && (
                <View style={od.dispRow}>
                  <Text style={od.dispLabel}>Qté à dispenser:</Text>
                  <TextInput
                    style={od.dispInput}
                    value={qtes[ligne.id] || ''}
                    onChangeText={v => setQtes(q => ({ ...q, [ligne.id]: v }))}
                    keyboardType="number-pad"
                    maxLength={3}
                  />
                </View>
              )}
            </View>
          </View>
        ))}
 
        {/* Bouton dispenser */}
        {canDispense && (
          <TouchableOpacity
            style={od.dispenserBtn}
            onPress={handleDispenser}
            disabled={dispensing}
          >
            {dispensing
              ? <ActivityIndicator color="#fff" />
              : <>
                <Ionicons name="medkit" size={20} color="#fff" />
                <Text style={od.dispenserBtnText}>Confirmer la dispensation</Text>
              </>
            }
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}
 
const od = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerCenter: { alignItems: 'center', gap: 4 },
  code: { fontSize: 15, fontWeight: '700', color: COLORS.secondary },
  body: { padding: 16 },
  alertBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#fdedec', borderRadius: 8, padding: 12, marginBottom: 12,
  },
  alertText: { fontSize: 13, color: COLORS.danger, flex: 1 },
  card: {
    backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 12, elevation: 1,
  },
  cardTitle: { fontSize: 13, fontWeight: '700', color: COLORS.gray, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  infoText: { fontSize: 14, color: COLORS.secondary },
  datesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 8 },
  dateItem: {},
  dateLabel: { fontSize: 11, color: COLORS.gray },
  dateVal: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  medicCard: {
    backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 8, elevation: 1,
  },
  medicCardDone: { opacity: 0.7, borderLeftWidth: 3, borderLeftColor: COLORS.primary },
  medicHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  medicLeft: { flex: 1 },
  medicNom: { fontSize: 15, fontWeight: '700', color: COLORS.secondary },
  medicDosage: { fontSize: 13, color: COLORS.primary, marginTop: 2 },
  medicPosologie: { fontSize: 12, color: COLORS.gray, marginTop: 3, lineHeight: 17 },
  medicQty: { marginTop: 8 },
  medicQtyText: { fontSize: 12, color: COLORS.gray },
  dispRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  dispLabel: { fontSize: 13, color: COLORS.secondary },
  dispInput: {
    width: 60, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8,
    padding: 6, fontSize: 16, fontWeight: '600', textAlign: 'center', color: COLORS.secondary,
  },
  dispenserBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: COLORS.primary, borderRadius: 12,
    padding: 16, marginTop: 8, marginBottom: 30,
  },
  dispenserBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});


// ─────────────────────────────────────────────