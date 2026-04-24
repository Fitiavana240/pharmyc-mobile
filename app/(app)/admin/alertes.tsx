// app/(app)/admin/alertes.tsx
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminService } from '../../../src/services/adminService';
import { COLORS } from '../../../src/constants/colors';
import { formatDate } from '../../../src/utils/formatters';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function AdminAlertesScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const [alertes, setAlertes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await adminService.getAlertes();
      setAlertes((res as any)?.data ?? res);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Alertes</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        {/* Paiements en attente */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Paiements en attente ({alertes?.paiements_en_attente?.length ?? 0})
          </Text>
          {alertes?.paiements_en_attente?.map((p: any) => (
            <TouchableOpacity
              key={p.id}
              style={styles.card}
              onPress={() => history.push(`/(app)/admin/paiements/${p.id}` as any)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.pharmacie}>{p.pharmacie_nom}</Text>
                <Text style={styles.montant}>{p.montant} Ar</Text>
              </View>
              <Text style={styles.moyen}>{p.moyen} · {p.nb_mois} mois</Text>
              <Text style={styles.date}>Soumis le : {formatDate(p.created_at)}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>En attente</Text>
              </View>
            </TouchableOpacity>
          ))}
          {alertes?.paiements_en_attente?.length === 0 && (
            <Text style={styles.empty}>Aucun paiement en attente</Text>
          )}
        </View>

        {/* Expiration proche */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Abonnements expirant dans 7 jours ({alertes?.expiration_proche?.length ?? 0})
          </Text>
          {alertes?.expiration_proche?.map((a: any) => (
            <View key={a.id_pharmacie} style={styles.card}>
              <Text style={styles.pharmacie}>{a.pharmacie_nom}</Text>
              <Text style={styles.date}>Expire le : {formatDate(a.date_fin)}</Text>
              <Text style={styles.jours}>Jours restants : {a.jours_restants}</Text>
            </View>
          ))}
          {alertes?.expiration_proche?.length === 0 && (
            <Text style={styles.empty}>Aucune expiration proche</Text>
          )}
        </View>

        {/* Expirés */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Abonnements expirés ({alertes?.expires?.length ?? 0})
          </Text>
          {alertes?.expires?.map((a: any) => (
            <View key={a.id_pharmacie} style={styles.card}>
              <Text style={styles.pharmacie}>{a.pharmacie_nom}</Text>
              <Text style={styles.date}>Expiré le : {formatDate(a.date_fin)}</Text>
              <Text style={styles.jours}>Depuis {a.jours_depuis} jours</Text>
            </View>
          ))}
          {alertes?.expires?.length === 0 && (
            <Text style={styles.empty}>Aucun abonnement expiré</Text>
          )}
        </View>
      </  ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.secondary, textAlign: 'center' },
  section: { margin: 12, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary, marginBottom: 8 },
  card: { backgroundColor: '#fff', borderRadius: 8, padding: 12, marginBottom: 6, elevation: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  pharmacie: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  montant: { fontSize: 14, fontWeight: 'bold', color: COLORS.primary },
  moyen: { fontSize: 12, color: COLORS.gray, marginBottom: 2 },
  date: { fontSize: 11, color: COLORS.gray },
  jours: { fontSize: 11, color: COLORS.warning, marginTop: 2 },
  badge: { alignSelf: 'flex-start', backgroundColor: COLORS.warning, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, marginTop: 6 },
  badgeText: { fontSize: 10, color: '#fff', fontWeight: 'bold' },
  empty: { textAlign: 'center', color: COLORS.gray, padding: 12 },
});