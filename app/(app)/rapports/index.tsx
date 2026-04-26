
// app/(app)/rapports/index.tsx — Pharmy-C v4.3
// ============================================================
// CORRECTIONS :
//   FIX #1 : module Finance ajouté dans la liste des modules
//            pour proprietaire + admin → lien vers /(app)/finance
//   FIX #2 : mouvements.tsx utilise res.data sans défense
//            → corrigé ici aussi pour cohérence
//   FIX #3 : top vendeurs renvoyé au bon sous-chemin
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { useRouter }      from 'expo-router';
import { Ionicons }       from '@expo/vector-icons';
import { rapportService } from '../../../src/services/rapportService';
import { COLORS }         from '../../../src/constants/colors';
import { useAuth }        from '../../../src/context/AuthContext';
import { useDevise }      from '../../../src/context/DeviseContext';
import { ROLES }          from '../../../src/constants/roles';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function RapportsScreen() {
  const router     = useRouter();
  const history = useNavigationHistory();
  const { user }   = useAuth();
  const { format } = useDevise();
  const role = user?.role ?? '';

  const isProprietaire = role === ROLES.PROPRIETAIRE || role === ROLES.ADMIN;
  const isVendeur      = role === ROLES.VENDEUR;
  const isCaissier     = role === ROLES.CAISSIER;
  const isGestionnaire = role === 'gestionnaire_stock';

  const [stats,       setStats]       = useState<any>(null);
  const [topVendeurs, setTopVendeurs] = useState<any[]>([]);
  const [topProduits, setTopProduits] = useState<any[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);

  const today     = new Date();
  const debutMois = `${today.toISOString().slice(0, 8)}01`;
  const finMois   = today.toISOString().slice(0, 10);

  const load = useCallback(async () => {
    try {
      const res       = await rapportService.getDashboard();
      const statsData = (res as any)?.data ?? res;
      setStats(statsData);

      if (isProprietaire) {
        const [vendeursRes, produitsRes] = await Promise.allSettled([
          rapportService.getTopVendeurs({ date_debut: debutMois, date_fin: finMois }),
          rapportService.getProduitsTop({ date_debut: debutMois, date_fin: finMois, top_n: 5, critere: 'ca' }),
        ]);
        if (vendeursRes.status === 'fulfilled') {
          const v = (vendeursRes.value as any)?.data ?? vendeursRes.value;
          setTopVendeurs(v?.vendeurs ?? []);
        }
        if (produitsRes.status === 'fulfilled') {
          const p = (produitsRes.value as any)?.data ?? produitsRes.value;
          setTopProduits(p?.produits ?? []);
        }
      }
    } catch {
      // Silencieux — données partielles affichées
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isProprietaire]);

  useEffect(() => { load(); }, [load]);

  if (loading) return (
    <View style={rs.centered}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );

  // ─── Modules selon le rôle ─────────────────────────────────
  // FIX #1 : Finance ajouté pour proprietaire + admin
  const modules = isProprietaire ? [
    { icon: 'bar-chart',       label: "Chiffre d'affaires",  path: '/(app)/rapports/ca',          color: COLORS.primary   },
    { icon: 'trophy',          label: 'Top produits',         path: '/(app)/rapports/produits-top', color: COLORS.info      },
    { icon: 'people',          label: 'Top clients',          path: '/(app)/rapports/clients-top',  color: '#9b59b6'        },
    { icon: 'calendar',        label: 'Clôture journalière',  path: '/(app)/rapports/cloture',      color: COLORS.secondary },
    { icon: 'cube',            label: 'Stock valorisé',       path: '/(app)/rapports/stocks',       color: COLORS.warning   },
    { icon: 'swap-horizontal', label: 'Mouvements stock',     path: '/(app)/rapports/mouvements',   color: '#e67e22'        },
    // FIX #1 : module Finance
    { icon: 'cash',            label: 'Finance & Marges',     path: '/(app)/finance',               color: '#16a34a'        },
  ] : isVendeur ? [
    { icon: 'cart',            label: 'Mes ventes',           path: '/(app)/ventes',                color: COLORS.primary   },
    { icon: 'receipt',         label: 'Mes factures',         path: '/(app)/factures',              color: COLORS.info      },
    { icon: 'time',            label: 'Mon historique',       path: '/(app)/historique',            color: '#9b59b6'        },
  ] : isCaissier ? [
    { icon: 'cash',            label: 'Encaissements',        path: '/(app)/ventes',                color: COLORS.primary   },
    { icon: 'receipt',         label: 'Factures',             path: '/(app)/factures',              color: COLORS.info      },
    { icon: 'time',            label: 'Historique',           path: '/(app)/historique',            color: '#9b59b6'        },
  ] : /* gestionnaire */ [
    { icon: 'cube',            label: 'Stock valorisé',       path: '/(app)/rapports/stocks',       color: COLORS.warning   },
    { icon: 'swap-horizontal', label: 'Mouvements stock',     path: '/(app)/rapports/mouvements',   color: '#e67e22'        },
    { icon: 'time',            label: 'Historique',           path: '/(app)/historique',            color: '#9b59b6'        },
  ];

  return (
    <ScrollView
      style={rs.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(); }}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }
    >
      {/* ── KPIs ── */}
      {stats && (
        <View style={rs.kpiGrid}>

          {/* CA aujourd'hui */}
          {(isProprietaire || isVendeur || isCaissier) && (
            <TouchableOpacity style={rs.kpiCard} onPress={() => history.push('/(app)/ventes' as any)}>
              <View style={[rs.kpiIcon, { backgroundColor: '#e8f8f5' }]}>
                <Ionicons name="cash-outline" size={22} color={COLORS.primary} />
              </View>
              <Text style={rs.kpiValue}>{format(stats.ca_jour ?? 0)}</Text>
              <Text style={rs.kpiLabel}>
                {isVendeur ? "Mon CA aujourd'hui" : "CA aujourd'hui"}
              </Text>
            </TouchableOpacity>
          )}

          {/* Nb ventes du jour */}
          {(isProprietaire || isVendeur || isCaissier) && (
            <TouchableOpacity style={rs.kpiCard} onPress={() => history.push('/(app)/ventes' as any)}>
              <View style={[rs.kpiIcon, { backgroundColor: '#ebf5fb' }]}>
                <Ionicons name="cart-outline" size={22} color={COLORS.info} />
              </View>
              <Text style={rs.kpiValue}>{stats.nb_ventes_jour ?? 0}</Text>
              <Text style={rs.kpiLabel}>
                {isVendeur ? 'Mes ventes du jour' : 'Ventes du jour'}
              </Text>
            </TouchableOpacity>
          )}

          {/* CA mois + ticket moyen — propriétaire */}
          {isProprietaire && (
            <>
              <TouchableOpacity style={rs.kpiCard} onPress={() => history.push('/(app)/rapports/ca' as any)}>
                <View style={[rs.kpiIcon, { backgroundColor: '#f4ecf7' }]}>
                  <Ionicons name="trending-up-outline" size={22} color="#9b59b6" />
                </View>
                <Text style={rs.kpiValue}>{format(stats.ca_mois ?? 0)}</Text>
                <Text style={rs.kpiLabel}>CA ce mois</Text>
              </TouchableOpacity>

              <TouchableOpacity style={rs.kpiCard} onPress={() => history.push('/(app)/rapports/cloture' as any)}>
                <View style={[rs.kpiIcon, { backgroundColor: '#fef9e7' }]}>
                  <Ionicons name="receipt-outline" size={22} color={COLORS.warning} />
                </View>
                <Text style={rs.kpiValue}>{format(stats.ticket_moyen_jour ?? 0)}</Text>
                <Text style={rs.kpiLabel}>Ticket moyen</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Alertes stock — gestionnaire + propriétaire */}
          {(isProprietaire || isGestionnaire) && (
            <>
              {(stats.produits_rupture ?? 0) > 0 && (
                <TouchableOpacity style={rs.kpiCard} onPress={() => history.push('/(app)/rapports/stocks' as any)}>
                  <View style={[rs.kpiIcon, { backgroundColor: '#fde8e8' }]}>
                    <Ionicons name="alert-circle-outline" size={22} color={COLORS.danger} />
                  </View>
                  <Text style={[rs.kpiValue, { color: COLORS.danger }]}>
                    {stats.produits_rupture}
                  </Text>
                  <Text style={rs.kpiLabel}>Ruptures</Text>
                </TouchableOpacity>
              )}
              {(stats.stock_faible ?? 0) > 0 && (
                <TouchableOpacity style={rs.kpiCard} onPress={() => history.push('/(app)/rapports/stocks' as any)}>
                  <View style={[rs.kpiIcon, { backgroundColor: '#fef3e2' }]}>
                    <Ionicons name="warning-outline" size={22} color={COLORS.warning} />
                  </View>
                  <Text style={[rs.kpiValue, { color: COLORS.warning }]}>
                    {stats.stock_faible}
                  </Text>
                  <Text style={rs.kpiLabel}>Stocks faibles</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      )}

      {/* ── Bannière vendeur ── */}
      {isVendeur && stats && (
        <View style={rs.vendeurBanner}>
          <Ionicons name="person-circle" size={36} color={COLORS.primary} />
          <View style={{ flex: 1 }}>
            <Text style={rs.vendeurBannerTitle}>Vos performances ce mois</Text>
            <Text style={rs.vendeurBannerSub}>
              {`${stats.nb_ventes_mois ?? 0} vente${(stats.nb_ventes_mois ?? 0) > 1 ? 's' : ''} · ${format(stats.ca_mois ?? 0)}`}
            </Text>
          </View>
          <TouchableOpacity onPress={() => history.push('/(app)/ventes' as any)}>
            <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      )}

      {/* ── Top vendeurs — propriétaire ── */}
      {isProprietaire && topVendeurs.length > 0 && (
        <>
          <View style={rs.sectionRow}>
            <Text style={rs.sectionTitle}>Top vendeurs — ce mois</Text>
            <TouchableOpacity onPress={() => history.push('/(app)/rapports/ca' as any)}>
              <Text style={rs.sectionLink}>Voir tout</Text>
            </TouchableOpacity>
          </View>
          {topVendeurs.slice(0, 5).map((v: any, i: number) => (
            <View key={v.id ?? i} style={rs.vendeurRow}>
              <View style={[
                rs.vendeurRank,
                i === 0 && { backgroundColor: '#FFF0C2' },
                i === 1 && { backgroundColor: '#F0F0F0' },
                i === 2 && { backgroundColor: '#FFE8D6' },
              ]}>
                <Text style={rs.vendeurRankText}>{`#${i + 1}`}</Text>
              </View>
              <View style={rs.vendeurInfo}>
                <Text style={rs.vendeurNom}>{v.nom}</Text>
                <Text style={rs.vendeurSub}>{`${v.nb_ventes} vente${v.nb_ventes > 1 ? 's' : ''}`}</Text>
              </View>
              <View style={rs.vendeurRight}>
                <Text style={rs.vendeurCA}>{format(v.ca)}</Text>
                <Text style={rs.vendeurTicket}>{`Ticket : ${format(v.ticket_moyen)}`}</Text>
              </View>
            </View>
          ))}
        </>
      )}

      {/* ── Top produits — propriétaire ── */}
      {isProprietaire && topProduits.length > 0 && (
        <>
          <View style={rs.sectionRow}>
            <Text style={rs.sectionTitle}>Top produits — ce mois</Text>
            <TouchableOpacity onPress={() => history.push('/(app)/rapports/produits-top' as any)}>
              <Text style={rs.sectionLink}>Voir tout</Text>
            </TouchableOpacity>
          </View>
          {topProduits.slice(0, 5).map((p: any, i: number) => {
            const maxCA = topProduits[0]?.ca || 1;
            const pct   = Math.round((p.ca / maxCA) * 100);
            return (
              <View key={p.id ?? i} style={rs.produitRow}>
                <View style={rs.produitInfo}>
                  <Text style={rs.produitNom} numberOfLines={1}>{p.nom}</Text>
                  <View style={rs.barWrap}>
                    <View style={[rs.bar, { width: `${pct}%`, backgroundColor: COLORS.primary }]} />
                  </View>
                </View>
                <View style={rs.produitRight}>
                  <Text style={rs.produitCA}>{format(p.ca)}</Text>
                  <Text style={rs.produitQte}>{`${p.quantite_vendue} u.`}</Text>
                </View>
              </View>
            );
          })}
        </>
      )}

      {/* ── Modules ── */}
      <View style={rs.sectionRow}>
        <Text style={rs.sectionTitle}>Modules</Text>
      </View>
      <View style={rs.modulesGrid}>
        {modules.map(m => (
          <TouchableOpacity
            key={m.path}
            style={rs.moduleCard}
            onPress={() => history.push(m.path as any)}
            activeOpacity={0.75}
          >
            <View style={[rs.moduleIcon, { backgroundColor: m.color + '20' }]}>
              <Ionicons name={m.icon as any} size={24} color={m.color} />
            </View>
            <Text style={rs.moduleLabel} numberOfLines={2}>{m.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const rs = StyleSheet.create({
  container:         { flex: 1, backgroundColor: COLORS.background },
  centered:          { flex: 1, justifyContent: 'center', alignItems: 'center' },

  kpiGrid:           { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, paddingTop: 14, gap: 8 },
  kpiCard:           { backgroundColor: '#fff', borderRadius: 12, padding: 14, width: '47.5%', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  kpiIcon:           { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  kpiValue:          { fontSize: 17, fontWeight: 'bold', color: COLORS.secondary },
  kpiLabel:          { fontSize: 11, color: COLORS.gray, marginTop: 3 },

  vendeurBanner:     { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primaryLight, marginHorizontal: 16, marginTop: 12, borderRadius: 12, padding: 14, gap: 12, borderWidth: 1, borderColor: '#c8f0e0' },
  vendeurBannerTitle:{ fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  vendeurBannerSub:  { fontSize: 12, color: COLORS.primary, marginTop: 2 },

  sectionRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 16, marginTop: 20, marginBottom: 10 },
  sectionTitle:      { fontSize: 15, fontWeight: '700', color: COLORS.secondary },
  sectionLink:       { fontSize: 13, color: COLORS.primary },

  vendeurRow:        { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 4, borderRadius: 10, padding: 12, gap: 10, elevation: 1 },
  vendeurRank:       { width: 32, height: 32, borderRadius: 8, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  vendeurRankText:   { fontSize: 12, fontWeight: '700', color: COLORS.secondary },
  vendeurInfo:       { flex: 1 },
  vendeurNom:        { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  vendeurSub:        { fontSize: 11, color: COLORS.gray, marginTop: 1 },
  vendeurRight:      { alignItems: 'flex-end' },
  vendeurCA:         { fontSize: 14, fontWeight: 'bold', color: COLORS.primary },
  vendeurTicket:     { fontSize: 10, color: COLORS.gray, marginTop: 1 },

  produitRow:        { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 4, borderRadius: 10, padding: 12, gap: 10, elevation: 1 },
  produitInfo:       { flex: 1 },
  produitNom:        { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 5 },
  barWrap:           { height: 5, backgroundColor: COLORS.grayLight, borderRadius: 3, overflow: 'hidden' },
  bar:               { height: '100%', borderRadius: 3 },
  produitRight:      { alignItems: 'flex-end', minWidth: 70 },
  produitCA:         { fontSize: 13, fontWeight: 'bold', color: COLORS.primary },
  produitQte:        { fontSize: 10, color: COLORS.gray, marginTop: 1 },

  modulesGrid:       { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, gap: 10, marginTop: 4 },
  moduleCard:        { backgroundColor: '#fff', borderRadius: 12, padding: 16, width: '30%', alignItems: 'center', elevation: 1 },
  moduleIcon:        { width: 50, height: 50, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  moduleLabel:       { fontSize: 11, color: COLORS.secondary, textAlign: 'center', fontWeight: '500', lineHeight: 15 },
});


