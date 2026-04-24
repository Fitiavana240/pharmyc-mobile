// app/(app)/produits/[id].tsx — version finale avec image fonctionnelle
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl, Image,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons }        from '@expo/vector-icons';
import { produitService }  from '../../../src/services/produitService';
import { useDevise }       from '../../../src/context/DeviseContext';
import { useAuth }         from '../../../src/context/AuthContext';
import { COLORS }          from '../../../src/constants/colors';
import { API_BASE_URL }    from '../../../src/constants/config'; // ← IMPORTANT
import { Produit }         from '../../../src/types';
import { useNavigationHistory } from '../../../src/context/NavigationHistoryContext';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';

const ROLES_MODIF = ['proprietaire', 'gestionnaire_stock', 'admin'];

function StatutStock({ produit }: { produit: Produit }) {
  const stock = produit.stock_total_piece ?? 0;
  const seuil = produit.seuil_alerte ?? 0;
  if (stock === 0)        return <View style={[sd.badge, { backgroundColor: '#fde8e8' }]}><Text style={[sd.badgeText, { color: COLORS.danger }]}>🚨 Rupture</Text></View>;
  if (stock <= seuil)     return <View style={[sd.badge, { backgroundColor: '#fef3e2' }]}><Text style={[sd.badgeText, { color: COLORS.warning }]}>⚠️ Stock faible</Text></View>;
  return <View style={[sd.badge, { backgroundColor: '#f0fdf4' }]}><Text style={[sd.badgeText, { color: '#16a34a' }]}>✓ En stock</Text></View>;
}

export default function ProduitDetailScreen() {
  const { id }      = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  //const { goBack } = useBackNavigation('/(app)/produits');
  const { format }  = useDevise();
  const { user }    = useAuth();

  const history = useNavigationHistory();

  const [produit,    setProduit]    = useState<Produit | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const canModifier = ROLES_MODIF.includes(user?.role ?? '');

  const load = useCallback(async () => {
    try {
      const res = await produitService.getProduit(Number(id));
      const p   = (res as any)?.data ?? res;
      setProduit(p);
    } catch {
      Alert.alert('Erreur', 'Produit introuvable', [{ text: 'OK', onPress: () => history.goBack() }]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleSupprimer = () => {
    Alert.alert(
      'Supprimer ce produit ?',
      `"${produit?.nom}" sera désactivé. Cette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer', style: 'destructive',
          onPress: async () => {
            try {
              await produitService.deleteProduit(Number(id));
              history.push('/(app)/produits' as any);
            } catch (e: any) {
              Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de supprimer');
            }
          },
        },
      ],
    );
  };

  if (loading) return (
    <View style={sd.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );
  if (!produit) return null;

  // Calculs
  const qpb = produit.quantite_par_boite   || 1;
  const ppb = produit.pieces_par_plaquette || 1;
  const sb  = produit.stock_boite          || 0;
  const totalBlisters = sb * qpb;
  const totalPieces   = produit.stock_total_piece ?? (sb * qpb * ppb);

  const prixBlister = produit.prix_plaquette ?? produit.prix_vente / qpb;
  const prixPiece   = produit.prix_piece     ?? produit.prix_vente / qpb / ppb;

  // Expiration
  let joursExp: number | null = null;
  let expirationAlerte = false;
  if (produit.date_expiration) {
    const exp  = new Date(produit.date_expiration);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    joursExp = Math.ceil((exp.getTime() - today.getTime()) / 86400000);
    expirationAlerte = joursExp <= 30;
  }

  // Construction de l'URL de l'image (comme dans index.tsx)
  const imageUrl = (produit as any).image_url
    ? `${API_BASE_URL}${(produit as any).image_url}`
    : null;

  return (
    <View style={sd.container}>
      {/* ── Header ── */}
      <View style={sd.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={sd.headerTitle} numberOfLines={1}>{produit.nom}</Text>
          <Text style={sd.headerCode}>{produit.code}</Text>
        </View>
        {canModifier && (
          <TouchableOpacity
            style={sd.editBtn}
            onPress={() => history.push(`/(app)/produits/modifier/${id}` as any)}
          >
            <Ionicons name="create-outline" size={20} color={COLORS.primary} />
            <Text style={sd.editBtnText}>Modifier</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
      >
        {/* ── IMAGE DU PRODUIT (identique à l'affichage liste) ── */}
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={sd.productImage} resizeMode="cover" />
        ) : (
          <View style={sd.imagePlaceholder}>
            <Ionicons name="cube" size={48} color={COLORS.gray} />
            <Text style={sd.placeholderText}>Aucune image</Text>
          </View>
        )}

        {/* ── Statut + catégorie ── */}
        <View style={sd.statusRow}>
          <StatutStock produit={produit} />
          {produit.categorie && (
            <View style={sd.catBadge}>
              <Text style={sd.catText}>{produit.categorie}</Text>
            </View>
          )}
          {expirationAlerte && joursExp !== null && (
            <View style={[sd.badge, { backgroundColor: joursExp < 0 ? '#fde8e8' : '#fef3e2' }]}>
              <Text style={[sd.badgeText, { color: joursExp < 0 ? COLORS.danger : COLORS.warning }]}>
                {joursExp < 0 ? '❌ Expiré' : `⏰ Exp. dans ${joursExp}j`}
              </Text>
            </View>
          )}
        </View>

        {/* ── Stock visuel ── */}
        <View style={sd.card}>
          <Text style={sd.cardTitle}>📦 Stock actuel</Text>
          <View style={sd.stockGrid}>
            {[
              { label: 'Boîtes',   val: sb,            color: COLORS.primary,  bg: '#eff6ff' },
              { label: 'Blisters', val: totalBlisters, color: '#7c3aed',       bg: '#f5f3ff' },
              { label: 'Pièces',   val: totalPieces,   color: '#16a34a',       bg: '#f0fdf4' },
            ].map(item => (
              <View key={item.label} style={[sd.stockItem, { backgroundColor: item.bg }]}>
                <Text style={[sd.stockVal, { color: item.color }]}>{item.val.toLocaleString('fr-FR')}</Text>
                <Text style={sd.stockLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
          <View style={sd.condRow}>
            <Text style={sd.condText}>
              1 boîte = {qpb} blister{qpb > 1 ? 's' : ''} × {ppb} pièce{ppb > 1 ? 's' : ''} = {qpb * ppb} pièces/boîte
            </Text>
          </View>
          <View style={sd.seuilRow}>
            <Ionicons name="notifications-outline" size={14} color={COLORS.gray} />
            <Text style={sd.seuilText}>
              Alerte déclenchée sous {produit.seuil_alerte} pièces
            </Text>
          </View>
        </View>

        {/* ── Prix ── */}
        <View style={sd.card}>
          <Text style={sd.cardTitle}>💰 Prix de vente</Text>
          <View style={sd.prixGrid}>
            {[
              { label: 'Par boîte',   val: format(produit.prix_vente), note: 'prix de base' },
              { label: 'Par blister', val: format(prixBlister),        note: `÷ ${qpb}`     },
              { label: 'Par pièce',   val: format(prixPiece),          note: `÷ ${qpb * ppb}` },
            ].map(p => (
              <View key={p.label} style={sd.prixItem}>
                <Text style={sd.prixVal}>{p.val}</Text>
                <Text style={sd.prixLabel}>{p.label}</Text>
                <Text style={sd.prixNote}>{p.note}</Text>
              </View>
            ))}
          </View>
          {produit.prix_gros ? (
            <View style={sd.prixGrosRow}>
              <Ionicons name="pricetag-outline" size={14} color={COLORS.info} />
              <Text style={sd.prixGrosText}>Prix gros : {format(produit.prix_gros)}</Text>
            </View>
          ) : null}
        </View>

        {/* ── Expiration ── */}
        {produit.date_expiration && (
          <View style={[sd.card, expirationAlerte && { borderColor: COLORS.warning, borderWidth: 1.5 }]}>
            <Text style={sd.cardTitle}>📅 Date d'expiration</Text>
            <Text style={[sd.expDate, joursExp !== null && joursExp < 0 && { color: COLORS.danger }]}>
              {new Date(produit.date_expiration).toLocaleDateString('fr-FR', {
                day: '2-digit', month: 'long', year: 'numeric',
              })}
            </Text>
            {joursExp !== null && (
              <Text style={[sd.expJours, {
                color: joursExp < 0 ? COLORS.danger : joursExp <= 30 ? COLORS.warning : COLORS.gray,
              }]}>
                {joursExp < 0
                  ? `Expiré depuis ${Math.abs(joursExp)} jour${Math.abs(joursExp) > 1 ? 's' : ''}`
                  : joursExp === 0
                  ? 'Expire aujourd\'hui'
                  : `Expire dans ${joursExp} jour${joursExp > 1 ? 's' : ''}`}
              </Text>
            )}
          </View>
        )}

        {/* ── Description ── */}
        {produit.description && (
          <View style={sd.card}>
            <Text style={sd.cardTitle}>📝 Description</Text>
            <Text style={sd.descText}>{produit.description}</Text>
          </View>
        )}

        {/* ── Actions rapides ── */}
        {canModifier && (
          <View style={sd.actionsGrid}>
            <TouchableOpacity
              style={[sd.actionBtn, { backgroundColor: '#eff6ff' }]}
              onPress={() => history.push('/(app)/entrees-stock' as any)}
            >
              <Ionicons name="arrow-down-circle" size={26} color={COLORS.info} />
              <Text style={[sd.actionText, { color: COLORS.info }]}>Entrée stock</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[sd.actionBtn, { backgroundColor: '#fef3e2' }]}
              onPress={() => history.push('/(app)/sorties-stock' as any)}
            >
              <Ionicons name="arrow-up-circle" size={26} color={COLORS.warning} />
              <Text style={[sd.actionText, { color: COLORS.warning }]}>Sortie stock</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[sd.actionBtn, { backgroundColor: '#eff6ff' }]}
              onPress={() => history.push(`/(app)/produits/modifier/${id}` as any)}
            >
              <Ionicons name="create" size={26} color={COLORS.primary} />
              <Text style={[sd.actionText, { color: COLORS.primary }]}>Modifier</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[sd.actionBtn, { backgroundColor: '#fde8e8' }]}
              onPress={handleSupprimer}
            >
              <Ionicons name="trash" size={26} color={COLORS.danger} />
              <Text style={[sd.actionText, { color: COLORS.danger }]}>Supprimer</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const sd = StyleSheet.create({
  container:        { flex: 1, backgroundColor: COLORS.background },
  centered:         { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:           { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerTitle:      { fontSize: 17, fontWeight: '700', color: COLORS.secondary },
  headerCode:       { fontSize: 11, color: COLORS.gray, marginTop: 1 },
  editBtn:          { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primaryLight, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  editBtnText:      { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  productImage:     { width: '100%', height: 200, borderRadius: 0, backgroundColor: COLORS.grayLight },
  imagePlaceholder: { width: '100%', height: 200, backgroundColor: COLORS.grayLight, justifyContent: 'center', alignItems: 'center' },
  placeholderText:  { marginTop: 8, fontSize: 13, color: COLORS.gray },
  statusRow:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  badge:            { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText:        { fontSize: 12, fontWeight: '600' },
  catBadge:         { backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  catText:          { fontSize: 12, color: COLORS.gray, fontWeight: '500' },
  card:             { backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 10, borderRadius: 14, padding: 16, elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  cardTitle:        { fontSize: 13, fontWeight: '700', color: COLORS.secondary, marginBottom: 14 },
  stockGrid:        { flexDirection: 'row', gap: 8, marginBottom: 12 },
  stockItem:        { flex: 1, borderRadius: 10, padding: 12, alignItems: 'center' },
  stockVal:         { fontSize: 22, fontWeight: 'bold' },
  stockLabel:       { fontSize: 11, color: COLORS.gray, marginTop: 3 },
  condRow:          { backgroundColor: '#f8fafc', borderRadius: 8, padding: 10, marginBottom: 8 },
  condText:         { fontSize: 12, color: COLORS.secondary, textAlign: 'center' },
  seuilRow:         { flexDirection: 'row', alignItems: 'center', gap: 6 },
  seuilText:        { fontSize: 12, color: COLORS.gray },
  prixGrid:         { flexDirection: 'row', gap: 8, marginBottom: 8 },
  prixItem:         { flex: 1, backgroundColor: COLORS.primaryLight, borderRadius: 10, padding: 12, alignItems: 'center' },
  prixVal:          { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  prixLabel:        { fontSize: 11, color: COLORS.secondary, marginTop: 3 },
  prixNote:         { fontSize: 9, color: COLORS.gray, marginTop: 2 },
  prixGrosRow:      { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  prixGrosText:     { fontSize: 12, color: COLORS.info },
  expDate:          { fontSize: 16, fontWeight: '600', color: COLORS.secondary },
  expJours:         { fontSize: 12, marginTop: 4 },
  descText:         { fontSize: 14, color: COLORS.secondary, lineHeight: 20 },
  actionsGrid:      { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 10, marginBottom: 8 },
  actionBtn:        { width: '47%', borderRadius: 12, padding: 16, alignItems: 'center', gap: 8 },
  actionText:       { fontSize: 13, fontWeight: '600' },
});