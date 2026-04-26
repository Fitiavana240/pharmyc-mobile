// app/(app)/factures/index.tsx — Pharmy-C v4.2
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { useRouter }       from 'expo-router';
import { Ionicons }        from '@expo/vector-icons';
import { factureService }  from '../../../src/services/factureService';
import { Facture }         from '../../../src/types';
import { formatDateTime }  from '../../../src/utils/formatters';
import { StatutBadge }     from '../../../src/components/shared/StatutBadge';
import { EmptyState }      from '../../../src/components/shared/EmptyState';
import { COLORS }          from '../../../src/constants/colors';
import { useDevise }       from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

const FILTRES = [
  { key: 'tous',     label: 'Toutes'   },
  { key: 'vente',    label: 'Ventes'   },
  { key: 'avoir',    label: 'Avoirs'   },
  { key: 'proforma', label: 'Proforma' },
];

const TYPE_ICON: Record<string, string> = {
  vente:    'receipt',
  avoir:    'return-down-back',
  proforma: 'document-outline',
};

export default function FacturesScreen() {
  const router     = useRouter();
  const history    = useNavigationHistory();
  const { format } = useDevise();

  const [factures,   setFactures]   = useState<Facture[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filtre,     setFiltre]     = useState('tous');

  const load = useCallback(async () => {
    try {
      const res  = await factureService.getFactures();
      const data = (res as any)?.data ?? res;
      setFactures(Array.isArray(data) ? data : []);
    } catch { /* silencieux */ }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = filtre === 'tous'
    ? factures
    : factures.filter(f => f.type_facture === filtre);

  const totalTTC = filtered.reduce((s, f) => s + Number(f.montant_ttc ?? 0), 0);

  if (loading) return (
    <View style={fs.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  return (
    <View style={fs.container}>
      <View style={fs.header}>
        <Text style={fs.title}>Factures</Text>
      </View>

      {/* Filtres */}
      <FlatList
        horizontal data={FILTRES} keyExtractor={f => f.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[fs.chip, filtre === item.key && fs.chipActive]}
            onPress={() => setFiltre(item.key)}
          >
            <Text style={[fs.chipText, filtre === item.key && fs.chipTextActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* Résumé */}
      {filtered.length > 0 && (
        <View style={fs.summaryBar}>
          <Text style={fs.summaryText}>
            {filtered.length} facture{filtered.length > 1 ? 's' : ''} ·{' '}
            <Text style={{ color: COLORS.primary, fontWeight: '700' }}>
              {format(totalTTC)}
            </Text>
          </Text>
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title="Aucune facture"
            subtitle="Les factures sont générées depuis les ventes"
          />
        }
        renderItem={({ item }) => {
          const iconName = TYPE_ICON[item.type_facture] ?? 'receipt';
          return (
            <TouchableOpacity
              style={fs.card}
              onPress={() => history.push(`/(app)/factures/${item.id}` as any)}
              activeOpacity={0.75}
            >
              <View style={[fs.iconBox, item.statut === 'annulee' && { opacity: 0.4 }]}>
                <Ionicons name={iconName as any} size={22} color={COLORS.info} />
              </View>
              <View style={fs.cardContent}>
                <View style={fs.cardTop}>
                  <Text style={fs.code}>{item.code}</Text>
                  <Text style={fs.montant}>{format(item.montant_ttc)}</Text>
                </View>
                <View style={fs.cardMid}>
                  <Text style={fs.numero}>
                    N° {item.numero_facture}/{new Date(item.date_facture).getFullYear()}
                  </Text>
                  <Text style={fs.date}>{formatDateTime(item.date_facture)}</Text>
                </View>
                <View style={fs.cardBot}>
                  <StatutBadge statut={item.statut} size="small" />
                  {item.pdf_url && (
                    <View style={fs.pdfBadge}>
                      <Ionicons name="document-text" size={11} color={COLORS.info} />
                      <Text style={fs.pdfBadgeText}>PDF</Text>
                    </View>
                  )}
                </View>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.grayLight} />
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const fs = StyleSheet.create({
  container:      { flex: 1, backgroundColor: COLORS.background },
  centered:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:         { paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:          { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  chip:           { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipActive:     { backgroundColor: COLORS.info, borderColor: COLORS.info },
  chipText:       { fontSize: 12, color: COLORS.gray },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  summaryBar:     { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: COLORS.primaryLight, borderBottomWidth: 1, borderBottomColor: '#c8f0e0' },
  summaryText:    { fontSize: 13, color: COLORS.secondary },
  card:           { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 12, padding: 12, elevation: 1, gap: 12, marginTop: 4 },
  iconBox:        { width: 44, height: 44, borderRadius: 12, backgroundColor: '#ebf5fb', justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  cardContent:    { flex: 1 },
  cardTop:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  cardMid:        { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  cardBot:        { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code:           { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  montant:        { fontSize: 15, fontWeight: 'bold', color: COLORS.primary },
  numero:         { fontSize: 11, color: COLORS.gray },
  date:           { fontSize: 11, color: COLORS.gray },
  pdfBadge:       { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#ebf5fb', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  pdfBadgeText:   { fontSize: 10, color: COLORS.info, fontWeight: '600' },
});