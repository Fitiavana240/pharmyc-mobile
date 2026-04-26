
// app/(app)/finance/index.tsx — Pharmy-C v4.2
// ============================================================
// Tableau de bord financier — propriétaire + admin uniquement
// Affiche : CA, Coûts achats, Bénéfice brut, Marge, Stock valorisé
// + Graphe évolution 6 mois + Top produits rentables
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useRouter }  from 'expo-router';
import { Ionicons }   from '@expo/vector-icons';
import { useDevise }  from '../../../src/context/DeviseContext';
import { useAuth }    from '../../../src/context/AuthContext';
import { COLORS }     from '../../../src/constants/colors';
import api            from '../../../src/services/api';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

// ─── Service ─────────────────────────────────────────────
const financeService = {
  getDashboard:  () => api.get('/finance/dashboard'),
  getMensuel:    (nb = 6) => api.get(`/finance/mensuel?nb_mois=${nb}`),
  getProduits:   () => api.get('/finance/produits?limit=10'),
};

// ─── Couleurs marge ───────────────────────────────────────
function couleurMarge(pct: number): string {
  if (pct >= 30) return '#16a34a';   // vert
  if (pct >= 15) return COLORS.warning;  // orange
  return COLORS.danger;              // rouge
}

// ─── Mini barre ──────────────────────────────────────────
function BarreProgression({ valeur, max, color }: { valeur: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min(valeur / max * 100, 100) : 0;
  return (
    <View style={bar.bg}>
      <View style={[bar.fill, { width: `${pct}%` as any, backgroundColor: color }]} />
    </View>
  );
}

const bar = StyleSheet.create({
  bg:   { height: 6, backgroundColor: '#e2e8f0', borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  fill: { height: '100%', borderRadius: 3 },
});

// ─────────────────────────────────────────────────────────
export default function FinanceScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  //const { history.back } = useBackNavigation('/(app)/dashboard');
  const { format }  = useDevise();
  const { user }    = useAuth();

  const [dashboard,  setDashboard]  = useState<any>(null);
  const [mensuel,    setMensuel]    = useState<any[]>([]);
  const [produits,   setProduits]   = useState<any[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [onglet,     setOnglet]     = useState<'mois' | 'produits' | 'achats'>('mois');

  const load = useCallback(async () => {
    try {
      const [d, m, p] = await Promise.all([
        financeService.getDashboard(),
        financeService.getMensuel(6),
        financeService.getProduits(),
      ]);
      setDashboard((d as any)?.data ?? d);
      setMensuel(Array.isArray((m as any)?.data ?? m) ? ((m as any)?.data ?? m) : []);
      setProduits(Array.isArray((p as any)?.data ?? p) ? ((p as any)?.data ?? p) : []);
    } catch (e: any) {
      if (e.response?.status === 403) {
        Alert.alert('Accès refusé', 'Ce module est réservé au propriétaire.');
        history.goBack();
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return (
    <View style={fs.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  const d = dashboard;
  const maxCA = mensuel.length > 0 ? Math.max(...mensuel.map(m => m.ca), 1) : 1;

  return (
    <View style={fs.container}>
      {/* ── Header ── */}
      <View style={fs.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={fs.title}>Tableau financier</Text>
          <Text style={fs.subtitle}>{d?.mois ?? ''}</Text>
        </View>
        {/* <TouchableOpacity onPress={() => history.push('/(app)/finance/achats' as any)}>
          <Ionicons name="list-outline" size={24} color={COLORS.primary} />
        </TouchableOpacity> */}
      </View>

      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
      >
        {/* ════════════════════════════════════════════
            KPIs PRINCIPAUX
        ════════════════════════════════════════════ */}
        {d && (
          <>
            {/* Ligne 1 : CA + Coûts */}
            <View style={fs.kpiRow}>
              <View style={[fs.kpiCard, { flex: 1, marginRight: 8 }]}>
                <View style={[fs.kpiIcon, { backgroundColor: '#eff6ff' }]}>
                  <Ionicons name="trending-up" size={20} color={COLORS.primary} />
                </View>
                <Text style={fs.kpiLabel}>CA ce mois</Text>
                <Text style={fs.kpiVal}>{format(d.ca_mois)}</Text>
                {d.ca_mois_precedent > 0 && (
                  <Text style={[fs.kpiEvol, { color: d.evolution_ca_pct >= 0 ? '#16a34a' : COLORS.danger }]}>
                    {d.evolution_ca_pct >= 0 ? '▲' : '▼'} {Math.abs(d.evolution_ca_pct)}%
                  </Text>
                )}
              </View>
              <View style={[fs.kpiCard, { flex: 1 }]}>
                <View style={[fs.kpiIcon, { backgroundColor: '#fef3e2' }]}>
                  <Ionicons name="cart" size={20} color={COLORS.warning} />
                </View>
                <Text style={fs.kpiLabel}>Achats ce mois</Text>
                <Text style={[fs.kpiVal, { color: COLORS.warning }]}>{format(d.cout_achats_mois)}</Text>
                {!d.has_prix_achat && (
                  <Text style={fs.kpiNote}>ℹ️ Prix d'achat à renseigner</Text>
                )}
              </View>
            </View>

            {/* Ligne 2 : Bénéfice + Marge */}
            <View style={fs.kpiRow}>
              <View style={[fs.kpiCard, { flex: 1, marginRight: 8 }]}>
                <View style={[fs.kpiIcon, { backgroundColor: d.benefice_brut >= 0 ? '#f0fdf4' : '#fde8e8' }]}>
                  <Ionicons name="cash" size={20} color={d.benefice_brut >= 0 ? '#16a34a' : COLORS.danger} />
                </View>
                <Text style={fs.kpiLabel}>Bénéfice brut</Text>
                <Text style={[fs.kpiVal, { color: d.benefice_brut >= 0 ? '#16a34a' : COLORS.danger }]}>
                  {d.benefice_brut >= 0 ? '' : '−'}{format(Math.abs(d.benefice_brut))}
                </Text>
              </View>
              <View style={[fs.kpiCard, { flex: 1 }]}>
                <View style={[fs.kpiIcon, { backgroundColor: '#f0fdf4' }]}>
                  <Ionicons name="stats-chart" size={20} color={couleurMarge(d.marge_brute_pct)} />
                </View>
                <Text style={fs.kpiLabel}>Marge brute</Text>
                <Text style={[fs.kpiVal, { color: couleurMarge(d.marge_brute_pct) }]}>
                  {d.marge_brute_pct}%
                </Text>
              </View>
            </View>

            {/* Stock valorisé */}
            <View style={[fs.kpiCard, fs.kpiCardWide]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[fs.kpiIcon, { backgroundColor: '#f5f3ff' }]}>
                    <Ionicons name="cube" size={20} color="#7c3aed" />
                  </View>
                  <View>
                    <Text style={fs.kpiLabel}>Stock valorisé</Text>
                    <Text style={[fs.kpiVal, { color: '#7c3aed' }]}>{format(d.stock_valorise)}</Text>
                  </View>
                </View>
                <View style={fs.stockBadge}>
                  <Text style={fs.stockBadgeText}>{d.nb_entrees_mois} entrée{d.nb_entrees_mois > 1 ? 's' : ''} ce mois</Text>
                </View>
              </View>
              {!d.has_prix_achat && (
                <View style={fs.warnBanner}>
                  <Ionicons name="information-circle-outline" size={14} color={COLORS.warning} />
                  <Text style={fs.warnText}>
                    Valeur estimée à 60% du prix de vente. Renseignez les prix d'achat pour un calcul exact.
                  </Text>
                </View>
              )}
            </View>
          </>
        )}

        {/* ════════════════════════════════════════════
            ONGLETS
        ════════════════════════════════════════════ */}
        <View style={fs.onglets}>
          {([
            { key: 'mois',     label: 'Par mois',  icon: 'calendar' },
            { key: 'produits', label: 'Produits',  icon: 'cube'     },
            { key: 'achats',   label: 'Achats',    icon: 'cart'     },
          ] as const).map(tab => (
            <TouchableOpacity
              key={tab.key}
              style={[fs.onglet, onglet === tab.key && fs.ongletActive]}
              onPress={() => setOnglet(tab.key)}
            >
              <Ionicons name={tab.icon as any} size={14}
                color={onglet === tab.key ? COLORS.primary : COLORS.gray} />
              <Text style={[fs.ongletText, onglet === tab.key && fs.ongletTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ════════════════════════════════════════════
            ONGLET : ÉVOLUTION PAR MOIS
        ════════════════════════════════════════════ */}
        {onglet === 'mois' && (
          <View style={fs.section}>
            <Text style={fs.sectionTitle}>Évolution sur 6 mois</Text>
            {mensuel.length === 0 ? (
              <Text style={fs.emptyText}>Aucune donnée disponible</Text>
            ) : (
              mensuel.map((m, i) => (
                <View key={i} style={fs.moisRow}>
                  <Text style={fs.moisLabel}>{m.mois_court}</Text>
                  <View style={{ flex: 1 }}>
                    {/* Barre CA */}
                    <View style={fs.moisBarre}>
                      <View style={[fs.moisBarreCA, {
                        width: `${Math.min(m.ca / maxCA * 100, 100)}%` as any,
                      }]} />
                      <Text style={fs.moisBarreLabel}>{format(m.ca)}</Text>
                    </View>
                    {/* Barre bénéfice */}
                    {m.benefice > 0 && (
                      <View style={[fs.moisBarre, { marginTop: 2 }]}>
                        <View style={[fs.moisBarreBenef, {
                          width: `${Math.min(m.benefice / maxCA * 100, 100)}%` as any,
                        }]} />
                        <Text style={[fs.moisBarreLabel, { color: '#16a34a' }]}>{format(m.benefice)}</Text>
                      </View>
                    )}
                  </View>
                  <View style={fs.moisMarge}>
                    <Text style={[fs.moisMargePct, { color: couleurMarge(m.marge_pct) }]}>
                      {m.marge_pct}%
                    </Text>
                    <Text style={fs.moisNbVentes}>{m.nb_ventes} vte{m.nb_ventes > 1 ? 's' : ''}</Text>
                  </View>
                </View>
              ))
            )}
            <View style={fs.legende}>
              <View style={fs.legendeItem}>
                <View style={[fs.legendeColor, { backgroundColor: COLORS.primary }]} />
                <Text style={fs.legendeText}>CA</Text>
              </View>
              <View style={fs.legendeItem}>
                <View style={[fs.legendeColor, { backgroundColor: '#16a34a' }]} />
                <Text style={fs.legendeText}>Bénéfice</Text>
              </View>
            </View>
          </View>
        )}

        {/* ════════════════════════════════════════════
            ONGLET : RENTABILITÉ PAR PRODUIT
        ════════════════════════════════════════════ */}
        {onglet === 'produits' && (
          <View style={fs.section}>
            <View style={fs.sectionHeader}>
              <Text style={fs.sectionTitle}>Top 10 produits</Text>
              <TouchableOpacity onPress={() => history.push('/(app)/finance/produits' as any)}>
                <Text style={fs.voirTout}>Voir tout →</Text>
              </TouchableOpacity>
            </View>
            {produits.length === 0 ? (
              <Text style={fs.emptyText}>Aucune vente enregistrée</Text>
            ) : (
              produits.map((p, i) => (
                <View key={p.id} style={fs.prodRow}>
                  <View style={fs.prodRank}>
                    <Text style={fs.prodRankNum}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={fs.prodTop}>
                      <Text style={fs.prodNom} numberOfLines={1}>{p.nom}</Text>
                      <Text style={[fs.prodMarge, { color: couleurMarge(p.marge_pct) }]}>
                        {p.marge_pct}%
                      </Text>
                    </View>
                    <View style={fs.prodMid}>
                      <Text style={fs.prodInfo}>CA : {format(p.ca)}</Text>
                      <Text style={fs.prodInfo}>Bénéf. : {format(p.benefice)}</Text>
                    </View>
                    <BarreProgression
                      valeur={p.benefice}
                      max={produits[0]?.benefice || 1}
                      color={couleurMarge(p.marge_pct)}
                    />
                    {!p.has_prix_achat && (
                      <Text style={fs.prodEstime}>* estimé</Text>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* ════════════════════════════════════════════
            ONGLET : DERNIERS ACHATS
        ════════════════════════════════════════════ */}
        {onglet === 'achats' && (
          <View style={fs.section}>
            <View style={fs.sectionHeader}>
              <Text style={fs.sectionTitle}>Dernières entrées stock</Text>
              <TouchableOpacity onPress={() => history.push('/(app)/finance/achats' as any)}>
                <Text style={fs.voirTout}>Tout voir →</Text>
              </TouchableOpacity>
            </View>
            <AchatsResume format={format} />
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

// ─── Résumé achats dans l'onglet ─────────────────────────
function AchatsResume({ format }: { format: (n: any) => string }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get('/finance/achats?limit=5')
      .then(res => setData((res as any)?.data ?? res))
      .catch(() => {});
  }, []);

  if (!data) return <ActivityIndicator color={COLORS.primary} style={{ padding: 20 }} />;

  return (
    <>
      {data.entrees?.length === 0 && (
        <Text style={fs.emptyText}>Aucune entrée de stock enregistrée</Text>
      )}
      {data.entrees?.map((e: any) => (
        <View key={e.id} style={fs.achatRow}>
          <View style={{ flex: 1 }}>
            <Text style={fs.achatNom} numberOfLines={1}>{e.produit_nom}</Text>
            <Text style={fs.achatInfo}>
              {e.date_entree} · {e.quantite} boîte{e.quantite > 1 ? 's' : ''}
              {e.fournisseur ? ` · ${e.fournisseur}` : ''}
            </Text>
          </View>
          {e.has_prix ? (
            <Text style={fs.achatMontant}>{format(e.montant_achat)}</Text>
          ) : (
            <Text style={fs.achatManquant}>Prix manquant</Text>
          )}
        </View>
      ))}
      {data.total_achats > 0 && (
        <View style={fs.achatTotal}>
          <Text style={fs.achatTotalLabel}>Total (5 dernières)</Text>
          <Text style={fs.achatTotalVal}>{format(data.total_achats)}</Text>
        </View>
      )}
    </>
  );
}

const fs = StyleSheet.create({
  container:       { flex: 1, backgroundColor: COLORS.background },
  centered:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:           { fontSize: 20, fontWeight: 'bold', color: COLORS.secondary },
  subtitle:        { fontSize: 12, color: COLORS.gray },

  kpiRow:          { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 12, gap: 0 },
  kpiCard:         { backgroundColor: '#fff', borderRadius: 14, padding: 14, elevation: 1, marginBottom: 8 },
  kpiCardWide:     { marginHorizontal: 16, marginBottom: 8 },
  kpiIcon:         { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  kpiLabel:        { fontSize: 11, color: COLORS.gray, marginBottom: 4 },
  kpiVal:          { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary },
  kpiEvol:         { fontSize: 11, marginTop: 3, fontWeight: '600' },
  kpiNote:         { fontSize: 10, color: COLORS.warning, marginTop: 3 },
  stockBadge:      { backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  stockBadgeText:  { fontSize: 11, color: COLORS.primary, fontWeight: '600' },
  warnBanner:      { flexDirection: 'row', alignItems: 'flex-start', gap: 6, backgroundColor: '#fef3e2', borderRadius: 8, padding: 8, marginTop: 10 },
  warnText:        { fontSize: 11, color: COLORS.warning, flex: 1, lineHeight: 15 },

  onglets:         { flexDirection: 'row', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, borderRadius: 12, padding: 4, elevation: 1 },
  onglet:          { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 9, borderRadius: 9 },
  ongletActive:    { backgroundColor: COLORS.primaryLight },
  ongletText:      { fontSize: 12, color: COLORS.gray },
  ongletTextActive:{ color: COLORS.primary, fontWeight: '700' },

  section:         { backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 10, borderRadius: 14, padding: 16, elevation: 1 },
  sectionHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle:    { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  voirTout:        { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  emptyText:       { fontSize: 13, color: COLORS.gray, textAlign: 'center', padding: 20 },

  // Mois
  moisRow:         { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  moisLabel:       { fontSize: 11, color: COLORS.gray, width: 30 },
  moisBarre:       { flexDirection: 'row', alignItems: 'center', gap: 6 },
  moisBarreCA:     { height: 8, borderRadius: 4, backgroundColor: COLORS.primary, minWidth: 4 },
  moisBarreBenef:  { height: 6, borderRadius: 3, backgroundColor: '#16a34a', minWidth: 4 },
  moisBarreLabel:  { fontSize: 10, color: COLORS.gray },
  moisMarge:       { alignItems: 'flex-end', minWidth: 46 },
  moisMargePct:    { fontSize: 13, fontWeight: '700' },
  moisNbVentes:    { fontSize: 10, color: COLORS.gray },
  legende:         { flexDirection: 'row', gap: 16, marginTop: 8 },
  legendeItem:     { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendeColor:    { width: 10, height: 10, borderRadius: 2 },
  legendeText:     { fontSize: 11, color: COLORS.gray },

  // Produits
  prodRow:         { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  prodRank:        { width: 24, height: 24, borderRadius: 12, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', flexShrink: 0, marginTop: 2 },
  prodRankNum:     { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  prodTop:         { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  prodNom:         { fontSize: 13, fontWeight: '600', color: COLORS.secondary, flex: 1 },
  prodMarge:       { fontSize: 13, fontWeight: '700', marginLeft: 8 },
  prodMid:         { flexDirection: 'row', gap: 16 },
  prodInfo:        { fontSize: 11, color: COLORS.gray },
  prodEstime:      { fontSize: 9, color: COLORS.warning, marginTop: 2 },

  // Achats
  achatRow:        { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  achatNom:        { fontSize: 13, fontWeight: '600', color: COLORS.secondary },
  achatInfo:       { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  achatMontant:    { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  achatManquant:   { fontSize: 11, color: COLORS.warning, fontStyle: 'italic' },
  achatTotal:      { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, marginTop: 6, borderTopWidth: 1, borderTopColor: COLORS.border },
  achatTotalLabel: { fontSize: 13, color: COLORS.gray },
  achatTotalVal:   { fontSize: 14, fontWeight: '700', color: COLORS.primary },
});
