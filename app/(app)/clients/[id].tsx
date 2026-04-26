
//ap/(app)/clients/[id].tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { clientService } from '../../../src/services/clientService';
import { venteService } from '../../../src/services/venteService';
import { Client, Vente } from '../../../src/types';
import { formatCurrency, formatDate, formatDateTime } from '../../../src/utils/formatters';
import { StatutBadge } from '../../../src/components/shared/StatutBadge';
import { COLORS } from '../../../src/constants/colors';
import { parseId } from '../../../src/utils/parseId';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
 
export default function ClientDetailScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { id } = useLocalSearchParams<{ id: string }>();
  const numericId = parseId(id);  // null si invalide
  const [client, setClient] = useState<Client | null>(null);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingVentes, setLoadingVentes] = useState(true);
  const load = useCallback(async () => {
    try {
      const res = await clientService.getClient(Number(id));
      setClient(res.data);
    } catch {
      Alert.alert('Erreur', 'Client introuvable');
      history.goBack();
    } finally {
      setLoading(false);
    }
  }, [id]);
 
  const loadVentes = useCallback(async () => {
    try {
      // On récupère toutes les ventes et on filtre par client
      const res = await venteService.getVentes();
      const clientVentes = res.data.filter((v: Vente) => v.id_client === Number(id));
      setVentes(clientVentes);
    } catch {
      // silencieux
    } finally {
      setLoadingVentes(false);
    }
  }, [id]);
 
  useEffect(() => {
  if (!numericId) { history.goBack(); return; }
  load();
}, [numericId]);
 
  const handleDelete = () => {
    Alert.alert(
      'Supprimer',
      `Supprimer le client "${client?.nom}" ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await clientService.deleteClient(Number(id));
              history.goBack();
            } catch (e: any) {
              Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de supprimer');
            }
          },
        },
      ]
    );
  };
 
  const totalCA = ventes
    .filter(v => ['confirmee', 'payee'].includes(v.statut))
    .reduce((sum, v) => sum + (v.total || 0), 0);
 
  const totalImpaye = ventes
    .filter(v => ['confirmee', 'payee'].includes(v.statut))
    .reduce((sum, v) => sum + (v.reste_a_payer || 0), 0);
 
  if (loading || !client) {
    return (
      <View style={cd.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }
 
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Header */}
      <View style={cd.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={cd.title} numberOfLines={1}>{client.nom}</Text>
        <View style={cd.headerActions}>
          <TouchableOpacity
            style={cd.actionBtn}
            onPress={() => history.push(`/(app)/clients/${id}/modifier`)}
          >
            <Ionicons name="pencil" size={18} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[cd.actionBtn, { marginLeft: 8 }]}
            onPress={handleDelete}
          >
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
          </TouchableOpacity>
        </View>
      </View>
 
      <ScrollView contentContainerStyle={cd.body}>
        {/* Profil */}
        <View style={cd.profileCard}>
          <View style={cd.profileAvatar}>
            <Text style={cd.profileAvatarText}>
              {client.nom.charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={cd.profileNom}>{client.nom}</Text>
          <Text style={cd.profileCode}>{client.code}</Text>
          {client.date_creation && (
            <Text style={cd.profileDate}>Client depuis le {formatDate(client.date_creation)}</Text>
          )}
        </View>
 
        {/* Stats rapides */}
        <View style={cd.statsRow}>
          <View style={cd.statCard}>
            <Text style={cd.statVal}>{ventes.length}</Text>
            <Text style={cd.statLabel}>Achats</Text>
          </View>
          <View style={cd.statCard}>
            <Text style={[cd.statVal, { color: COLORS.primary }]}>
              {formatCurrency(totalCA)}
            </Text>
            <Text style={cd.statLabel}>CA total</Text>
          </View>
          <View style={cd.statCard}>
            <Text style={[cd.statVal, { color: totalImpaye > 0 ? COLORS.danger : COLORS.gray, fontSize: 14 }]}>
              {formatCurrency(totalImpaye)}
            </Text>
            <Text style={cd.statLabel}>Impayé</Text>
          </View>
        </View>
 
        {/* Coordonnées */}
        <Text style={cd.sectionTitle}>Coordonnées</Text>
        <View style={cd.coordCard}>
          {client.telephone ? (
            <TouchableOpacity
              style={cd.coordRow}
              onPress={() => Linking.openURL(`tel:${client.telephone}`)}
            >
              <View style={[cd.coordIcon, { backgroundColor: '#e8f8f5' }]}>
                <Ionicons name="call" size={18} color={COLORS.primary} />
              </View>
              <View style={cd.coordContent}>
                <Text style={cd.coordLabel}>Téléphone</Text>
                <Text style={cd.coordValue}>{client.telephone}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.grayLight} />
            </TouchableOpacity>
          ) : null}
 
          {client.email ? (
            <TouchableOpacity
              style={[cd.coordRow, cd.coordBorder]}
              onPress={() => Linking.openURL(`mailto:${client.email}`)}
            >
              <View style={[cd.coordIcon, { backgroundColor: '#ebf5fb' }]}>
                <Ionicons name="mail" size={18} color={COLORS.info} />
              </View>
              <View style={cd.coordContent}>
                <Text style={cd.coordLabel}>Email</Text>
                <Text style={cd.coordValue}>{client.email}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.grayLight} />
            </TouchableOpacity>
          ) : null}
 
          {client.adresse ? (
            <View style={[cd.coordRow, cd.coordBorder]}>
              <View style={[cd.coordIcon, { backgroundColor: '#fef9e7' }]}>
                <Ionicons name="location" size={18} color={COLORS.warning} />
              </View>
              <View style={cd.coordContent}>
                <Text style={cd.coordLabel}>Adresse</Text>
                <Text style={cd.coordValue}>{client.adresse}</Text>
              </View>
            </View>
          ) : null}
 
          {!client.telephone && !client.email && !client.adresse && (
            <View style={cd.coordEmpty}>
              <Text style={cd.coordEmptyText}>Aucune coordonnée renseignée</Text>
            </View>
          )}
        </View>
 
        {/* Bouton nouvelle vente */}
        <TouchableOpacity
          style={cd.newVenteBtn}
          onPress={() => history.push('/(app)/ventes/ajouter')}
        >
          <Ionicons name="cart-outline" size={20} color="#fff" />
          <Text style={cd.newVenteBtnText}>Nouvelle vente pour ce client</Text>
        </TouchableOpacity>
 
        {/* Historique achats */}
        <Text style={cd.sectionTitle}>
          Historique des achats ({ventes.length})
        </Text>
        {loadingVentes ? (
          <ActivityIndicator color={COLORS.primary} style={{ padding: 20 }} />
        ) : ventes.length === 0 ? (
          <View style={cd.emptyVentes}>
            <Ionicons name="receipt-outline" size={40} color={COLORS.grayLight} />
            <Text style={cd.emptyVentesText}>Aucun achat enregistré</Text>
          </View>
        ) : (
          ventes.slice(0, 10).map(v => (
            <TouchableOpacity
              key={v.id}
              style={cd.venteRow}
              onPress={() => history.push(`/(app)/ventes/${v.id}`)}
            >
              <View style={cd.venteLeft}>
                <Text style={cd.venteCode}>{v.code}</Text>
                <Text style={cd.venteDate}>{formatDateTime(v.date_vente)}</Text>
              </View>
              <View style={cd.venteRight}>
                <Text style={cd.venteTotal}>{formatCurrency(v.total)}</Text>
                <StatutBadge statut={v.statut} />
              </View>
            </TouchableOpacity>
          ))
        )}
 
        {ventes.length > 10 && (
          <Text style={cd.moreVentes}>
            + {ventes.length - 10} autres achats
          </Text>
        )}
      </ScrollView>
    </View>
  );
}
 
const cd = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  title: {
    flex: 1, fontSize: 18, fontWeight: '700',
    color: COLORS.secondary, marginHorizontal: 12,
  },
  headerActions: { flexDirection: 'row' },
  actionBtn: {
    width: 36, height: 36, borderRadius: 8,
    backgroundColor: COLORS.grayLight,
    justifyContent: 'center', alignItems: 'center',
  },
  body: { padding: 16 },
  profileCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 24,
    alignItems: 'center', marginBottom: 12,
    elevation: 2, shadowColor: '#000',
    shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  profileAvatar: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  profileAvatarText: { fontSize: 32, fontWeight: 'bold', color: COLORS.primary },
  profileNom: { fontSize: 20, fontWeight: '700', color: COLORS.secondary },
  profileCode: {
    fontSize: 12, color: COLORS.gray, marginTop: 4,
    backgroundColor: COLORS.grayLight, paddingHorizontal: 10,
    paddingVertical: 2, borderRadius: 10, overflow: 'hidden',
  },
  profileDate: { fontSize: 12, color: COLORS.gray, marginTop: 6 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statCard: {
    flex: 1, backgroundColor: '#fff', borderRadius: 10,
    padding: 14, alignItems: 'center', elevation: 1,
  },
  statVal: { fontSize: 16, fontWeight: 'bold', color: COLORS.secondary },
  statLabel: { fontSize: 11, color: COLORS.gray, marginTop: 3, textAlign: 'center' },
  sectionTitle: {
    fontSize: 12, fontWeight: '700', color: COLORS.gray,
    textTransform: 'uppercase', letterSpacing: 0.8,
    marginBottom: 8, marginTop: 4,
  },
  coordCard: {
    backgroundColor: '#fff', borderRadius: 12,
    overflow: 'hidden', marginBottom: 12, elevation: 1,
  },
  coordRow: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14,
  },
  coordBorder: { borderTopWidth: 1, borderTopColor: COLORS.grayLight },
  coordIcon: {
    width: 38, height: 38, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  coordContent: { flex: 1 },
  coordLabel: { fontSize: 11, color: COLORS.gray },
  coordValue: { fontSize: 14, fontWeight: '500', color: COLORS.secondary, marginTop: 1 },
  coordEmpty: { padding: 20, alignItems: 'center' },
  coordEmptyText: { fontSize: 14, color: COLORS.gray },
  newVenteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: COLORS.primary,
    borderRadius: 12, padding: 14, marginBottom: 16,
  },
  newVenteBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  emptyVentes: { alignItems: 'center', padding: 30 },
  emptyVentesText: { fontSize: 14, color: COLORS.gray, marginTop: 10 },
  venteRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 10, padding: 12, marginBottom: 6, elevation: 1,
  },
  venteLeft: {},
  venteCode: { fontSize: 13, fontWeight: '700', color: COLORS.secondary },
  venteDate: { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  venteRight: { alignItems: 'flex-end', gap: 4 },
  venteTotal: { fontSize: 15, fontWeight: 'bold', color: COLORS.primary },
  moreVentes: {
    textAlign: 'center', fontSize: 13, color: COLORS.gray,
    padding: 12, marginBottom: 10,
  },
});

