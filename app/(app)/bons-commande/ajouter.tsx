// app/(app)/bons-commande/ajouter.tsx — Pharmy-C v4.3
// MODIFICATION : synchronisation automatique des prix fournisseur à la création du brouillon

import api from '../../../src/services/api';
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert,
  TouchableOpacity, ActivityIndicator, ScrollView,
  Platform, Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons }            from '@expo/vector-icons';
import DateTimePicker          from '@react-native-community/datetimepicker';
import { bonCommandeService }  from '../../../src/services/bonCommandeService';
import { fournisseurService }  from '../../../src/services/fournisseurService';
import { produitService }      from '../../../src/services/produitService';
import { prixFournisseurService } from '../../../src/services/prixFournisseurService';
import { Fournisseur, Produit } from '../../../src/types';
import { COLORS }              from '../../../src/constants/colors';
import { useDevise }           from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

// ─── Types ───────────────────────────────────────────────────
interface LigneBC {
  id:                number;
  id_produit:        number;
  produit_nom:       string;
  quantite:          string;
  prix_ht:           string;       // prix d'achat unitaire HT (= coût réel)
  prix_vente?:       number;       // pour calcul marge
  stock_actuel?:     number;
  est_stock_faible?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────
function formatDateAffichage(d: Date | null): string {
  if (!d) return 'Non définie';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function dateToISO(d: Date | null): string | undefined {
  if (!d) return undefined;
  return d.toISOString().split('T')[0];
}

function calculerMarge(prixHT: number, prixVente: number): number | null {
  if (!prixVente || prixVente <= 0 || prixHT <= 0) return null;
  return Math.round(((prixVente - prixHT) / prixVente) * 100);
}

function couleurMarge(pct: number): string {
  if (pct >= 30) return '#16a34a';
  if (pct >= 15) return COLORS.warning;
  return COLORS.danger;
}

// ═════════════════════════════════════════════════════════════
export default function AjouterBonCommandeScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { format }            = useDevise();
  const { preselectLowStock } = useLocalSearchParams<{ preselectLowStock?: string }>();

  // ── État données ─────────────────────────────────────────
  const [fournisseurs,         setFournisseurs]         = useState<Fournisseur[]>([]);
  const [produits,             setProduits]             = useState<Produit[]>([]);
  const [selectedFournisseur,  setSelectedFournisseur]  = useState<Fournisseur | null>(null);
  const [fSearch,              setFSearch]              = useState('');
  const [pSearch,              setPSearch]              = useState('');
  const [lignes,               setLignes]               = useState<LigneBC[]>([]);
  const [tva,                  setTva]                  = useState('0');
  const [notes,                setNotes]                = useState('');
  const [saving,               setSaving]               = useState(false);
  const [loadingData,          setLoadingData]          = useState(true);
  const [nextId,               setNextId]               = useState(1);
  const [loadingPrix, setLoadingPrix] = useState(false);
  const [prixInfos, setPrixInfos] = useState<Record<number, any>>({});

  // ── Date de livraison — DateTimePicker ───────────────────
  const [dateLivraison,        setDateLivraison]        = useState<Date | null>(null);
  const [showDatePicker,       setShowDatePicker]       = useState(false);

  // ── Chargement ───────────────────────────────────────────
  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [fRes, pRes] = await Promise.all([
          fournisseurService.getFournisseurs(),
          produitService.getProduits(),
        ]);
        const fData: Fournisseur[] = (fRes as any)?.data ?? fRes;
        const pData: Produit[]     = (pRes as any)?.data ?? pRes;
        setFournisseurs(Array.isArray(fData) ? fData : []);
        setProduits(Array.isArray(pData) ? pData : []);

        // Pré-sélection stock faible
        if (preselectLowStock === 'true') {
          const lowRes  = await produitService.getLowStock();
          const lowData: Produit[] = (lowRes as any)?.data ?? lowRes;
          if (Array.isArray(lowData) && lowData.length > 0) {
            setLignes(lowData.map((p, i) => ({
              id:               i + 1,
              id_produit:       p.id,
              produit_nom:      p.nom,
              quantite:         String(Math.max(1, (p.seuil_alerte || 10) - (p.stock_boite || 0))),
              prix_ht:          (p as any).prix_achat ? String((p as any).prix_achat) : '',
              prix_vente:       Number(p.prix_vente),
              stock_actuel:     p.stock_boite,
              est_stock_faible: true,
            })));
            setNextId(lowData.length + 1);
            Alert.alert(
              `${lowData.length} produit${lowData.length > 1 ? 's' : ''} pré-sélectionné${lowData.length > 1 ? 's' : ''}`,
              'Ajustez les quantités et saisissez les prix d\'achat HT.',
            );
          }
        }
      } catch {
        Alert.alert('Erreur', 'Impossible de charger les données');
      } finally {
        setLoadingData(false);
      }
    };
    fetchAll();
  }, [preselectLowStock]);

  useEffect(() => {
    if (!selectedFournisseur) return;
    lignes.forEach(ligne => {
      fetchPrixFournisseur(ligne.id_produit, selectedFournisseur.id);
    });
  }, [selectedFournisseur]);

  // ── Filtres ───────────────────────────────────────────────
  const filtF = fSearch
    ? fournisseurs.filter(f => f.nom.toLowerCase().includes(fSearch.toLowerCase())).slice(0, 5)
    : [];

  const filtP = pSearch
    ? produits.filter(p =>
        p.nom.toLowerCase().includes(pSearch.toLowerCase()) &&
        !lignes.find(l => l.id_produit === p.id)
      ).slice(0, 6)
    : [];

  // ── Gestion lignes ────────────────────────────────────────
  const addLigne = (p: Produit) => {
    if (lignes.find(l => l.id_produit === p.id)) return;
    const newLigne: LigneBC = {
      id: nextId,
      id_produit: p.id,
      produit_nom: p.nom,
      quantite: '1',
      prix_ht: '',
      prix_vente: Number(p.prix_vente),
      stock_actuel: p.stock_boite,
      est_stock_faible: (p.stock_total_piece || 0) <= (p.seuil_alerte || 0),
    };
    setLignes(prev => [...prev, newLigne]);
    setNextId(prev => prev + 1);
    setPSearch('');

    if (selectedFournisseur) {
      fetchPrixFournisseur(p.id, selectedFournisseur.id);
    }
  };

  const updateLigne = (id: number, key: string, val: string) =>
    setLignes(ls => ls.map(l => l.id === id ? { ...l, [key]: val } : l));

  const removeLigne = (id: number) =>
    setLignes(ls => ls.filter(l => l.id !== id));

  // ── Calculs totaux ────────────────────────────────────────
  const totalHT  = lignes.reduce((s, l) =>
    s + (parseFloat(l.quantite) || 0) * (parseFloat(l.prix_ht) || 0), 0
  );
  const tauxTva  = parseFloat(tva) || 0;
  const totalTTC = totalHT * (1 + tauxTva / 100);

  const totalVente = lignes.reduce((s, l) => {
    const pv = l.prix_vente || 0;
    const qt = parseFloat(l.quantite) || 0;
    return s + pv * qt;
  }, 0);
  const margeGlobale = totalVente > 0
    ? Math.round(((totalVente - totalHT) / totalVente) * 100)
    : null;

  // ── Sauvegarde + synchronisation prix fournisseur ──────────
  const handleSave = async () => {
    if (!selectedFournisseur) {
      Alert.alert('Erreur', 'Sélectionnez un fournisseur');
      return;
    }
    if (lignes.length === 0) {
      Alert.alert('Erreur', 'Ajoutez au moins un produit');
      return;
    }
    const invalid = lignes.find(l => !l.prix_ht || parseFloat(l.prix_ht) <= 0);
    if (invalid) {
      Alert.alert('Prix manquant', `Saisissez le prix d'achat HT pour : ${invalid.produit_nom}`);
      return;
    }

    setSaving(true);
    try {
      const res = await bonCommandeService.createBonCommande({
        id_fournisseur:        selectedFournisseur.id,
        date_livraison_prevue: dateToISO(dateLivraison),
        taux_tva:              tauxTva,
        notes:                 notes || undefined,
        lignes: lignes.map(l => ({
          id_produit:         l.id_produit,
          quantite_commandee: parseInt(l.quantite) || 1,
          prix_unitaire_ht:   parseFloat(l.prix_ht),
        })),
      });
      const bc = (res as any)?.data ?? res;

      // ── SYNCHRONISATION PRIX FOURNISSEUR ──
      // Pour chaque ligne dont le prix est valide, on enregistre/maj dans prix_fournisseur
      const upsertPromises = lignes.map(async (ligne) => {
        const prixHT = parseFloat(ligne.prix_ht);
        if (prixHT > 0 && selectedFournisseur) {
          try {
            await prixFournisseurService.upsert({
              id_produit: ligne.id_produit,
              id_fournisseur: selectedFournisseur.id,
              prix_ht: prixHT,
            });
          } catch (e) {
            console.warn(`Échec upsert prix pour produit ${ligne.id_produit}`, e);
            // On ne bloque pas la création du bon
          }
        }
      });
      await Promise.all(upsertPromises);
      // ─────────────────────────────────────

      Alert.alert(
        '✅ Brouillon créé !',
        `Bon ${bc?.code ?? ''} enregistré.\nLes prix d'achat ont été mémorisés pour ce fournisseur.`,
        [
          { text: 'Modifier', onPress: () => history.replace(`/(app)/bons-commande/${bc?.id}` as any) },
          { text: 'Retour à la liste', onPress: () => history.goBack() },
        ],
      );
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la création');
    } finally {
      setSaving(false);
    }
  };

  const fetchPrixFournisseur = async (produitId: number, fournisseurId: number) => {
    setLoadingPrix(true);
    try {
      const res = await api.get(`/prix-fournisseur/lookup?id_produit=${produitId}&id_fournisseur=${fournisseurId}`);
      const data = (res as any)?.data ?? res;
      if (data.prix_ht && data.prix_ht > 0) {
        setLignes(ls => ls.map(l =>
          l.id_produit === produitId
            ? { ...l, prix_ht: String(data.prix_ht) }
            : l
        ));
        setPrixInfos(prev => ({ ...prev, [produitId]: data }));
      } else {
        setPrixInfos(prev => ({ ...prev, [produitId]: { source: data.source, ...data } }));
      }
    } catch {
      // Pas de prix, rien à faire
    } finally {
      setLoadingPrix(false);
    }
  };

  if (loadingData) return (
    <View style={s.centered}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );

  // ════════════════════════════════════════════════════════
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>

      {/* ── Header ── */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={s.title}>Nouveau bon de commande</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          {saving
            ? <ActivityIndicator color={COLORS.primary} size="small" />
            : <Text style={s.saveText}>Créer</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">

        {/* ── Bandeau stock faible ── */}
        {lignes.some(l => l.est_stock_faible) && (
          <View style={s.infoBanner}>
            <Ionicons name="information-circle-outline" size={16} color={COLORS.info} />
            <Text style={s.infoBannerText}>
              Produits surlignés : stock sous le seuil d'alerte. Ajustez les quantités et saisissez les prix d'achat HT.
            </Text>
          </View>
        )}

        {/* ════════════════════════════════════════════════
            FOURNISSEUR
        ════════════════════════════════════════════════ */}
        <Text style={s.section}>Fournisseur *</Text>
        {selectedFournisseur ? (
          <View style={s.selectedBox}>
            <View style={{ flex: 1 }}>
              <Text style={s.selectedNom}>{selectedFournisseur.nom}</Text>
              {!!selectedFournisseur.conditions_paiement && (
                <Text style={s.selectedSub}>
                  {`Paiement : ${selectedFournisseur.conditions_paiement}`}
                </Text>
              )}
              {!!selectedFournisseur.delai_livraison && (
                <Text style={s.selectedSub}>
                  {`Délai habituel : ${selectedFournisseur.delai_livraison} jours`}
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={() => setSelectedFournisseur(null)}>
              <Ionicons name="close-circle" size={22} color={COLORS.gray} />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <TextInput
              style={s.input}
              placeholder="Rechercher un fournisseur..."
              value={fSearch}
              onChangeText={setFSearch}
            />
            {filtF.length > 0 && (
              <View style={s.dropList}>
                {filtF.map(f => (
                  <TouchableOpacity
                    key={f.id}
                    style={s.dropItem}
                    onPress={() => { setSelectedFournisseur(f); setFSearch(''); }}
                  >
                    <Text style={s.dropText}>{f.nom}</Text>
                    {!!f.delai_livraison && (
                      <Text style={s.dropSub}>{`Délai : ${f.delai_livraison} j`}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}

        {/* ════════════════════════════════════════════════
            DATE DE LIVRAISON
        ════════════════════════════════════════════════ */}
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Date de livraison prévue</Text>
            <TouchableOpacity
              style={s.dateBtn}
              onPress={() => setShowDatePicker(true)}
            >
              <Ionicons name="calendar-outline" size={18} color={COLORS.primary} />
              <Text style={[
                s.dateBtnText,
                !dateLivraison && { color: COLORS.gray },
              ]}>
                {formatDateAffichage(dateLivraison)}
              </Text>
              {dateLivraison && (
                <TouchableOpacity onPress={() => setDateLivraison(null)}>
                  <Ionicons name="close-circle" size={16} color={COLORS.gray} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          </View>
          <View style={{ width: 88, marginLeft: 10 }}>
            <Text style={s.label}>TVA (%)</Text>
            <TextInput
              style={s.input}
              placeholder="0"
              value={tva}
              onChangeText={setTva}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {/* DateTimePicker Android */}
        {showDatePicker && Platform.OS === 'android' && (
          <DateTimePicker
            value={dateLivraison ?? new Date()}
            mode="date"
            minimumDate={new Date()}
            display="default"
            onChange={(_, selected) => {
              setShowDatePicker(false);
              if (selected) setDateLivraison(selected);
            }}
          />
        )}

        {/* iOS modal */}
        {showDatePicker && Platform.OS === 'ios' && (
          <Modal transparent animationType="slide">
            <View style={s.iosPickerOverlay}>
              <View style={s.iosPickerBox}>
                <View style={s.iosPickerHeader}>
                  <Text style={s.iosPickerTitle}>Date de livraison</Text>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <Text style={s.iosPickerDone}>Confirmer</Text>
                  </TouchableOpacity>
                </View>
                <DateTimePicker
                  value={dateLivraison ?? new Date()}
                  mode="date"
                  minimumDate={new Date()}
                  display="spinner"
                  locale="fr-FR"
                  onChange={(_, selected) => {
                    if (selected) setDateLivraison(selected);
                  }}
                />
              </View>
            </View>
          </Modal>
        )}

        {/* ════════════════════════════════════════════════
            PRODUITS & LIGNES
        ════════════════════════════════════════════════ */}
        <Text style={s.section}>
          {`Produits${lignes.length > 0 ? ` (${lignes.length})` : ''}`}
        </Text>

        <TextInput
          style={s.input}
          placeholder="Rechercher un produit à commander..."
          value={pSearch}
          onChangeText={setPSearch}
        />

        {filtP.length > 0 && (
          <View style={s.dropList}>
            {filtP.map(p => {
              const isFaible = (p.stock_total_piece || 0) <= (p.seuil_alerte || 0);
              const prixAchat = (p as any).prix_achat;
              return (
                <TouchableOpacity key={p.id} style={s.dropItem} onPress={() => addLigne(p)}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.dropText}>{p.nom}</Text>
                    <Text style={[s.dropSub, isFaible && { color: COLORS.warning }]}>
                      {`Stock : ${p.stock_boite} boîtes${isFaible ? ' ⚠️' : ''}`}
                    </Text>
                    {prixAchat && parseFloat(String(prixAchat)) > 0 && (
                      <Text style={s.dropSub}>
                        {`Dernier PA : ${format(prixAchat)}/bt`}
                      </Text>
                    )}
                  </View>
                  <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* ── Lignes BC ── */}
        {lignes.map(ligne => {
          const qte    = parseFloat(ligne.quantite) || 0;
          const prixHT = parseFloat(ligne.prix_ht)  || 0;
          const totalLigne = qte * prixHT;
          const marge = ligne.prix_vente
            ? calculerMarge(prixHT, ligne.prix_vente)
            : null;

          return (
            <View key={ligne.id} style={[
              s.ligneCard,
              ligne.est_stock_faible && s.ligneCardWarning,
            ]}>
              <View style={s.ligneHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.ligneNom} numberOfLines={1}>{ligne.produit_nom}</Text>
                  {ligne.stock_actuel !== undefined && (
                    <Text style={[s.ligneStockInfo, ligne.est_stock_faible && { color: COLORS.warning }]}>
                      {`Stock actuel : ${ligne.stock_actuel} boîtes${ligne.est_stock_faible ? ' ⚠️ Faible' : ''}`}
                    </Text>
                  )}
                </View>
                <TouchableOpacity onPress={() => removeLigne(ligne.id)}>
                  <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                </TouchableOpacity>
              </View>

              <View style={s.ligneFields}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Quantité (boîtes)</Text>
                  <TextInput
                    style={s.smallInput}
                    value={ligne.quantite}
                    onChangeText={v => updateLigne(ligne.id, 'quantite', v)}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                    <Text style={s.fieldLabel}>Prix achat HT *</Text>
                    <View style={s.achatTag}>
                      <Text style={s.achatTagText}>PA</Text>
                    </View>
                  </View>
                  <TextInput
                    style={[s.smallInput, !ligne.prix_ht && { borderColor: COLORS.warning }]}
                    value={ligne.prix_ht}
                    onChangeText={v => updateLigne(ligne.id, 'prix_ht', v)}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                  />
                </View>
                <View style={{ width: 88, marginLeft: 8 }}>
                  <Text style={s.fieldLabel}>Total HT</Text>
                  <Text style={s.ligneTotal}>
                    {totalLigne > 0 ? format(totalLigne) : '—'}
                  </Text>
                </View>
              </View>

              {prixInfos[ligne.id_produit] && (
                <View style={s.prixDetails}>
                  {prixInfos[ligne.id_produit].source === 'fournisseur_exact' && (
                    <>
                      <Text style={s.detailText}>
                        Dernier achat : {prixInfos[ligne.id_produit].derniere_commande} · {prixInfos[ligne.id_produit].nb_commandes} commande(s)
                      </Text>
                      {prixInfos[ligne.id_produit].prix_min_ht && (
                        <Text style={s.detailText}>
                          Fourchette : {format(prixInfos[ligne.id_produit].prix_min_ht)} – {format(prixInfos[ligne.id_produit].prix_max_ht)}
                        </Text>
                      )}
                    </>
                  )}
                  {prixInfos[ligne.id_produit].source === 'aucun' && (
                    <Text style={s.detailTextWarning}>Aucun prix connu chez ce fournisseur — premier achat</Text>
                  )}
                </View>
              )}

              {ligne.prix_vente && ligne.prix_vente > 0 && prixHT > 0 && (
                <View style={s.margeRow}>
                  <View style={s.margePVBox}>
                    <Text style={s.margePVLabel}>PV actuel</Text>
                    <Text style={s.margePVVal}>{format(ligne.prix_vente)}</Text>
                  </View>
                  {marge !== null && (
                    <View style={[s.margeBadge, { backgroundColor: couleurMarge(marge) + '20' }]}>
                      <Ionicons name="trending-up" size={12} color={couleurMarge(marge)} />
                      <Text style={[s.margeBadgeText, { color: couleurMarge(marge) }]}>
                        {`Marge : ${marge}%`}
                      </Text>
                    </View>
                  )}
                  {marge !== null && marge < 15 && (
                    <View style={s.margeAlert}>
                      <Ionicons name="warning-outline" size={11} color={COLORS.danger} />
                      <Text style={s.margeAlertText}>Marge faible</Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          );
        })}

        {/* Totaux */}
        {lignes.length > 0 && (
          <View style={s.totauxCard}>
            <Text style={s.totauxTitle}>Résumé de la commande</Text>
            <View style={s.totauxRow}>
              <Text style={s.totauxLabel}>Total achat HT</Text>
              <Text style={s.totauxVal}>{format(totalHT)}</Text>
            </View>
            {tauxTva > 0 && (
              <View style={s.totauxRow}>
                <Text style={s.totauxLabel}>{`TVA ${tauxTva}%`}</Text>
                <Text style={s.totauxVal}>{format(totalTTC - totalHT)}</Text>
              </View>
            )}
            <View style={[s.totauxRow, s.totauxRowBorder]}>
              <Text style={[s.totauxLabel, { fontWeight: '700', fontSize: 15 }]}>Total TTC</Text>
              <Text style={[s.totauxVal, { color: COLORS.primary, fontSize: 17, fontWeight: 'bold' }]}>
                {format(totalTTC)}
              </Text>
            </View>
            {margeGlobale !== null && totalHT > 0 && (
              <>
                <View style={s.totauxSep} />
                <View style={s.totauxRow}>
                  <Text style={s.totauxLabel}>CA vente estimé</Text>
                  <Text style={[s.totauxVal, { color: COLORS.secondary }]}>{format(totalVente)}</Text>
                </View>
                <View style={s.totauxRow}>
                  <Text style={s.totauxLabel}>Bénéfice brut estimé</Text>
                  <Text style={[s.totauxVal, { color: '#16a34a', fontWeight: '700' }]}>
                    {format(totalVente - totalHT)}
                  </Text>
                </View>
                <View style={[s.margeGlobaleBox, { borderColor: couleurMarge(margeGlobale) + '60' }]}>
                  <Ionicons name="stats-chart" size={16} color={couleurMarge(margeGlobale)} />
                  <Text style={[s.margeGlobaleText, { color: couleurMarge(margeGlobale) }]}>
                    {`Marge brute globale : ${margeGlobale}%`}
                  </Text>
                  <Text style={s.margeGlobaleNote}>
                    {margeGlobale >= 30 ? '✅ Bonne' : margeGlobale >= 15 ? '⚠️ Correcte' : '❌ Faible'}
                  </Text>
                </View>
              </>
            )}
          </View>
        )}

        {/* Notes */}
        <Text style={s.label}>Notes pour le fournisseur</Text>
        <TextInput
          style={[s.input, { height: 72, textAlignVertical: 'top' }]}
          placeholder="Instructions de livraison, références, etc."
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        <TouchableOpacity
          style={[s.saveBottomBtn, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator color="#fff" size="small" />
            : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="save-outline" size={20} color="#fff" />
                <Text style={s.saveBottomText}>Enregistrer en brouillon</Text>
              </View>
            )
          }
        </TouchableOpacity>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────
const s = StyleSheet.create({
  centered:         { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:            { fontSize: 15, fontWeight: '700', color: COLORS.secondary, flex: 1, marginHorizontal: 8 },
  saveText:         { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  body:             { padding: 16, paddingBottom: 40 },
  infoBanner:       { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#ebf5fb', borderRadius: 8, padding: 12, marginBottom: 12 },
  infoBannerText:   { flex: 1, fontSize: 13, color: COLORS.info, lineHeight: 18 },
  section:          { fontSize: 11, fontWeight: '700', color: COLORS.gray, marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: 1 },
  label:            { fontSize: 12, color: COLORS.gray, marginBottom: 4, marginTop: 10 },
  input:            { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, backgroundColor: '#fff', marginBottom: 8, color: COLORS.secondary },
  row:              { flexDirection: 'row', alignItems: 'flex-start' },
  selectedBox:      { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.primaryLight, borderRadius: 8, padding: 12, marginBottom: 8 },
  selectedNom:      { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  selectedSub:      { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  dropList:         { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, maxHeight: 220, overflow: 'hidden', marginBottom: 8, backgroundColor: '#fff' },
  dropItem:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  dropText:         { fontSize: 14, color: COLORS.secondary, flex: 1, fontWeight: '600' },
  dropSub:          { fontSize: 11, color: COLORS.gray, marginTop: 1 },
  dateBtn:          { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#fff', marginBottom: 8 },
  dateBtnText:      { flex: 1, fontSize: 14, color: COLORS.secondary, fontWeight: '500' },
  iosPickerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  iosPickerBox:     { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingBottom: 20 },
  iosPickerHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  iosPickerTitle:   { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  iosPickerDone:    { fontSize: 15, color: COLORS.primary, fontWeight: '700' },
  ligneCard:        { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1, borderLeftWidth: 3, borderLeftColor: COLORS.info },
  ligneCardWarning: { borderLeftColor: COLORS.warning },
  ligneHeader:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  ligneNom:         { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  ligneStockInfo:   { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  ligneFields:      { flexDirection: 'row', alignItems: 'flex-end' },
  fieldLabel:       { fontSize: 11, color: COLORS.gray, marginBottom: 4 },
  smallInput:       { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 6, padding: 8, fontSize: 14, color: COLORS.secondary },
  ligneTotal:       { fontSize: 14, fontWeight: '700', color: COLORS.info, paddingBottom: 8 },
  achatTag:         { backgroundColor: '#eff6ff', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
  achatTagText:     { fontSize: 9, fontWeight: '800', color: COLORS.info },
  margeRow:         { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: COLORS.grayLight },
  margePVBox:       { flexDirection: 'row', alignItems: 'center', gap: 4 },
  margePVLabel:     { fontSize: 10, color: COLORS.gray },
  margePVVal:       { fontSize: 12, fontWeight: '600', color: COLORS.secondary },
  margeBadge:       { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  margeBadgeText:   { fontSize: 11, fontWeight: '700' },
  margeAlert:       { flexDirection: 'row', alignItems: 'center', gap: 3 },
  margeAlertText:   { fontSize: 10, color: COLORS.danger },
  totauxCard:       { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, elevation: 1 },
  totauxTitle:      { fontSize: 12, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
  totauxRow:        { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  totauxRowBorder:  { borderTopWidth: 1, borderTopColor: COLORS.grayLight, paddingTop: 8, marginTop: 4 },
  totauxLabel:      { fontSize: 14, color: COLORS.gray },
  totauxVal:        { fontSize: 14, color: COLORS.secondary },
  totauxSep:        { height: 1, backgroundColor: COLORS.grayLight, marginVertical: 8 },
  margeGlobaleBox:  { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#f0fdf4', borderRadius: 8, padding: 10, marginTop: 6, borderWidth: 1 },
  margeGlobaleText: { flex: 1, fontSize: 13, fontWeight: '700' },
  margeGlobaleNote: { fontSize: 11, color: COLORS.gray },
  saveBottomBtn:    { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primary, borderRadius: 12, padding: 16, marginTop: 8 },
  saveBottomText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  prixDetails:      { marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: COLORS.grayLight },
  detailText:       { fontSize: 11, color: COLORS.gray, marginBottom: 2 },
  detailTextWarning:{ fontSize: 11, color: COLORS.warning, marginBottom: 2 },
});