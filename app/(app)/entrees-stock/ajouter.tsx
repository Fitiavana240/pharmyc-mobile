// app/(app)/entrees-stock/ajouter.tsx — v4.4 auto‑prix fournisseur

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, ActivityIndicator, Alert, Modal,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { produitService }      from '../../../src/services/produitService';
import { fournisseurService }  from '../../../src/services/fournisseurService';
import { stockService }        from '../../../src/services/stockService';
import api                     from '../../../src/services/api';
import { Produit, Fournisseur } from '../../../src/types';
import { COLORS }              from '../../../src/constants/colors';
import { useDevise }           from '../../../src/context/DeviseContext';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

// ─── Helpers ───────────────────────────────────────────────
function formatDateAffichage(d: Date | null): string {
  if (!d) return 'Non définie';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function dateToISO(d: Date | null): string | undefined {
  if (!d) return undefined;
  return d.toISOString().split('T')[0];
}

function calculerMarge(prixAchat: number, prixVente: number, qpb: number, ppp: number): number | null {
  if (!prixAchat || prixAchat <= 0 || !prixVente || prixVente <= 0) return null;
  const pvPiece = prixVente / (qpb * ppp);
  const paPiece = prixAchat / (qpb * ppp);
  return Math.round(((pvPiece - paPiece) / pvPiece) * 100);
}

function couleurMarge(pct: number): string {
  if (pct >= 30) return '#16a34a';
  if (pct >= 15) return COLORS.warning;
  return COLORS.danger;
}

// ─── Types ─────────────────────────────────────────────────
interface LigneEntree {
  id:            number;
  id_produit:    number;
  produit_nom:   string;
  quantite:      string;
  prix_achat:    string;      // prix unitaire HT (par boîte)
  prix_vente?:   number;
  qpb?:          number;
  ppp?:          number;
  stock_actuel?: number;
  prixInfos?: {
    source: 'fournisseur_exact' | 'prix_global' | 'aucun';
    prix_min_ht?: number;
    prix_max_ht?: number;
    nb_commandes?: number;
    derniere_commande?: string;
  };
}

// ─────────────────────────────────────────────────────────
export default function AjouterEntreeStockScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { format } = useDevise();

  // ── Données de base ────────────────────────────────────
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [produits,     setProduits]     = useState<Produit[]>([]);
  const [loadingData,  setLoadingData]  = useState(true);
  const [saving,       setSaving]       = useState(false);

  // ── Sélections ─────────────────────────────────────────
  const [selectedFournisseur, setSelectedFournisseur] = useState<Fournisseur | null>(null);
  const [fSearch, setFSearch] = useState('');
  const [pSearch, setPSearch] = useState('');
  const [lignes, setLignes] = useState<LigneEntree[]>([]);
  const [nextId, setNextId] = useState(1);

  // ── Champs généraux ────────────────────────────────────
  const [typeEntree, setTypeEntree] = useState('achat');
  const [notes, setNotes] = useState('');
  const [dateEntree, setDateEntree] = useState<Date | null>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // ── Pour l'ajout rapide de produit ─────────────────────
  const [showAddModal, setShowAddModal] = useState(false);
  const [tempProduit, setTempProduit] = useState<Produit | null>(null);
  const [tempQuantite, setTempQuantite] = useState('1');
  const [tempPrix, setTempPrix] = useState('');
  const [tempPrixInfos, setTempPrixInfos] = useState<any>(null);
  const [loadingPrix, setLoadingPrix] = useState(false);

  // ── Chargement initial ─────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        const [pRes, fRes] = await Promise.all([
          produitService.getProduits(),
          fournisseurService.getFournisseurs({ actif: true }),
        ]);
        setProduits((pRes as any)?.data ?? pRes);
        setFournisseurs((fRes as any)?.data ?? fRes);
      } catch (error) {
        Alert.alert('Erreur', 'Impossible de charger les données');
      } finally {
        setLoadingData(false);
      }
    };
    init();
  }, []);

  // ── Filtres pour les dropdowns ─────────────────────────
  const filtF = fSearch
    ? fournisseurs.filter(f =>
        f.nom.toLowerCase().includes(fSearch.toLowerCase())
      ).slice(0, 5)
    : [];

  const filtP = pSearch
    ? produits.filter(p =>
        p.nom.toLowerCase().includes(pSearch.toLowerCase()) &&
        !lignes.find(l => l.id_produit === p.id)
      ).slice(0, 6)
    : [];

  // ── Récupération du prix fournisseur pour un produit ───
  const fetchPrixFournisseur = useCallback(async (produitId: number, fournisseurId: number) => {
    setLoadingPrix(true);
    try {
      const res = await api.get(`/prix-fournisseur/lookup?id_produit=${produitId}&id_fournisseur=${fournisseurId}`);
      const data = (res as any)?.data ?? res;
      const infos = {
        source: data.source,
        prix_min_ht: data.prix_min_ht,
        prix_max_ht: data.prix_max_ht,
        nb_commandes: data.nb_commandes,
        derniere_commande: data.derniere_commande,
      };
      return { prix: data.prix_ht, infos };
    } catch {
      return { prix: null, infos: { source: 'aucun' } };
    } finally {
      setLoadingPrix(false);
    }
  }, []);

  // ── Ouverture de la modale d'ajout de produit ──────────
  const openAddModal = async (produit: Produit) => {
    setTempProduit(produit);
    setTempQuantite('1');
    setTempPrix('');
    setTempPrixInfos(null);
    setShowAddModal(true);
    if (selectedFournisseur) {
      setLoadingPrix(true);
      const { prix, infos } = await fetchPrixFournisseur(produit.id, selectedFournisseur.id);
      if (prix) setTempPrix(String(prix));
      setTempPrixInfos(infos);
      setLoadingPrix(false);
    } else {
      // Pas de fournisseur → prix global du produit si existant
      const prixGlobal = (produit as any).prix_achat;
      if (prixGlobal && parseFloat(String(prixGlobal)) > 0) {
        setTempPrix(String(prixGlobal));
        setTempPrixInfos({ source: 'prix_global' });
      }
    }
  };

  // Rafraîchir le prix depuis le fournisseur (bouton dans la modale)
  const refreshPrix = async () => {
    if (tempProduit && selectedFournisseur) {
      setLoadingPrix(true);
      const { prix, infos } = await fetchPrixFournisseur(tempProduit.id, selectedFournisseur.id);
      if (prix) setTempPrix(String(prix));
      setTempPrixInfos(infos);
      setLoadingPrix(false);
    }
  };

  // ── Ajout depuis la modale ─────────────────────────────
  const handleAddFromModal = () => {
    if (!tempProduit) return;
    const qte = parseInt(tempQuantite);
    if (isNaN(qte) || qte <= 0) {
      Alert.alert('Erreur', 'Quantité invalide');
      return;
    }
    const prix = parseFloat(tempPrix);
    if (isNaN(prix) || prix <= 0) {
      Alert.alert('Erreur', 'Prix d\'achat invalide');
      return;
    }
    const newLigne: LigneEntree = {
      id: nextId,
      id_produit: tempProduit.id,
      produit_nom: tempProduit.nom,
      quantite: tempQuantite,
      prix_achat: tempPrix,
      prix_vente: tempProduit.prix_vente,
      qpb: tempProduit.quantite_par_boite,
      ppp: tempProduit.pieces_par_plaquette,
      stock_actuel: tempProduit.stock_boite,
      prixInfos: tempPrixInfos,
    };
    setLignes(prev => [...prev, newLigne]);
    setNextId(prev => prev + 1);
    setShowAddModal(false);
    setTempProduit(null);
    setTempQuantite('1');
    setTempPrix('');
    setTempPrixInfos(null);
  };

  // ── Suppression d'une ligne ────────────────────────────
  const removeLigne = (id: number) => {
    setLignes(prev => prev.filter(l => l.id !== id));
  };

  // ── Modification d'une ligne existante ─────────────────
  const updateLigne = (id: number, field: keyof LigneEntree, value: string) => {
    setLignes(prev => prev.map(l =>
      l.id === id ? { ...l, [field]: value } : l
    ));
  };

  // ── Calcul des totaux ──────────────────────────────────
  const totalHT = lignes.reduce((sum, l) => {
    const q = parseFloat(l.quantite) || 0;
    const p = parseFloat(l.prix_achat) || 0;
    return sum + (q * p);
  }, 0);

  const tauxTva = 0;
  const totalTTC = totalHT;

  const totalVente = lignes.reduce((sum, l) => {
    const q = parseFloat(l.quantite) || 0;
    const pv = l.prix_vente || 0;
    return sum + (q * pv);
  }, 0);
  const margeGlobale = totalVente > 0
    ? Math.round(((totalVente - totalHT) / totalVente) * 100)
    : null;

  // ── Sauvegarde (batch) ─────────────────────────────────
  const handleSave = async () => {
    if (!selectedFournisseur) {
      Alert.alert('Erreur', 'Sélectionnez un fournisseur');
      return;
    }
    if (lignes.length === 0) {
      Alert.alert('Erreur', 'Ajoutez au moins un produit');
      return;
    }

    const missing = lignes.filter(l => !l.prix_achat || parseFloat(l.prix_achat) <= 0);
    if (missing.length > 0) {
      Alert.alert(
        'Prix manquant',
        `Veuillez saisir un prix d'achat pour : ${missing.map(l => l.produit_nom).join(', ')}`
      );
      return;
    }

    setSaving(true);
    let success = 0;
    let errors = 0;

    for (const ligne of lignes) {
      try {
        await stockService.addEntree({
          id_produit:          ligne.id_produit,
          quantite:            parseInt(ligne.quantite),
          type_entree:         typeEntree,
          fournisseur:         selectedFournisseur.nom,
          id_fournisseur:      selectedFournisseur.id,
          date_entree:         dateToISO(dateEntree),
          prix_achat_unitaire: parseFloat(ligne.prix_achat),
          notes:               notes || undefined,
        });
        success++;
      } catch (e) {
        console.error(`Erreur pour produit ${ligne.produit_nom}`, e);
        errors++;
      }
    }

    if (errors === 0) {
      Alert.alert(
        '✅ Entrées enregistrées',
        `${success} produit(s) ajouté(s) au stock.`,
        [
          { text: 'Ajouter d\'autres', onPress: resetForm },
          { text: 'Retour', onPress: () => history.goBack() },
        ]
      );
    } else {
      Alert.alert(
        '⚠️ Partiellement enregistré',
        `${success} produit(s) ajoutés, ${errors} erreur(s). Vérifiez les logs.`
      );
    }
    setSaving(false);
  };

  const resetForm = () => {
    setSelectedFournisseur(null);
    setLignes([]);
    setTypeEntree('achat');
    setNotes('');
    setDateEntree(new Date());
    setFSearch('');
    setPSearch('');
    setNextId(1);
  };

  if (loadingData) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={s.title}>Nouvelle entrée de stock</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Text style={s.saveText}>Enregistrer</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">

        {/* ── Fournisseur ── */}
        <Text style={s.section}>Fournisseur *</Text>
        {selectedFournisseur ? (
          <View style={s.selectedBox}>
            <View style={{ flex: 1 }}>
              <Text style={s.selectedNom}>{selectedFournisseur.nom}</Text>
              {selectedFournisseur.conditions_paiement && (
                <Text style={s.selectedSub}>
                  {`Paiement : ${selectedFournisseur.conditions_paiement}`}
                </Text>
              )}
              {selectedFournisseur.delai_livraison && (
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
                    onPress={() => {
                      setSelectedFournisseur(f);
                      setFSearch('');
                    }}
                  >
                    <Text style={s.dropText}>{f.nom}</Text>
                    {f.delai_livraison && (
                      <Text style={s.dropSub}>{`Délai : ${f.delai_livraison} j`}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}

        {/* ── Date et type ── */}
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Date d'entrée</Text>
            <TouchableOpacity style={s.dateBtn} onPress={() => setShowDatePicker(true)}>
              <Ionicons name="calendar-outline" size={18} color={COLORS.primary} />
              <Text style={[s.dateBtnText, !dateEntree && { color: COLORS.gray }]}>
                {formatDateAffichage(dateEntree)}
              </Text>
              {dateEntree && (
                <TouchableOpacity onPress={() => setDateEntree(null)}>
                  <Ionicons name="close-circle" size={16} color={COLORS.gray} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={s.label}>Type d'entrée</Text>
            <View style={s.typeSelector}>
              {['achat', 'don', 'retour'].map(t => (
                <TouchableOpacity
                  key={t}
                  style={[s.typeChip, typeEntree === t && s.typeChipActive]}
                  onPress={() => setTypeEntree(t)}
                >
                  <Text style={[s.typeChipText, typeEntree === t && s.typeChipTextActive]}>
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {showDatePicker && Platform.OS === 'android' && (
          <DateTimePicker
            value={dateEntree ?? new Date()}
            mode="date"
            maximumDate={new Date()}
            display="default"
            onChange={(_, selected) => {
              setShowDatePicker(false);
              if (selected) setDateEntree(selected);
            }}
          />
        )}

        {showDatePicker && Platform.OS === 'ios' && (
          <Modal transparent animationType="slide">
            <View style={s.iosPickerOverlay}>
              <View style={s.iosPickerBox}>
                <View style={s.iosPickerHeader}>
                  <Text style={s.iosPickerTitle}>Date d'entrée</Text>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <Text style={s.iosPickerDone}>Confirmer</Text>
                  </TouchableOpacity>
                </View>
                <DateTimePicker
                  value={dateEntree ?? new Date()}
                  mode="date"
                  maximumDate={new Date()}
                  display="spinner"
                  locale="fr-FR"
                  onChange={(_, selected) => {
                    if (selected) setDateEntree(selected);
                  }}
                />
              </View>
            </View>
          </Modal>
        )}

        {/* ── Ajout de produits ── */}
        <Text style={s.section}>
          Produits {lignes.length > 0 ? `(${lignes.length})` : ''}
        </Text>

        <TextInput
          style={s.input}
          placeholder="Rechercher un produit à ajouter..."
          value={pSearch}
          onChangeText={setPSearch}
        />

        {filtP.length > 0 && (
          <View style={s.dropList}>
            {filtP.map(p => (
              <TouchableOpacity
                key={p.id}
                style={s.dropItem}
                onPress={() => openAddModal(p)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.dropText}>{p.nom}</Text>
                  <Text style={s.dropSub}>
                    Stock : {p.stock_boite} boîtes · PV : {format(p.prix_vente)}
                  </Text>
                  {(p as any).prix_achat && (
                    <Text style={s.dropSub}>
                      Dernier PA : {format((p as any).prix_achat)}
                    </Text>
                  )}
                </View>
                <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ── Liste des lignes ── */}
        {lignes.map(ligne => {
          const qte = parseFloat(ligne.quantite) || 0;
          const prix = parseFloat(ligne.prix_achat) || 0;
          const totalLigne = qte * prix;
          const marge = ligne.prix_vente && prix > 0
            ? calculerMarge(prix, ligne.prix_vente, ligne.qpb || 1, ligne.ppp || 1)
            : null;

          return (
            <View key={ligne.id} style={s.ligneCard}>
              <View style={s.ligneHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.ligneNom}>{ligne.produit_nom}</Text>
                  <Text style={s.ligneStock}>
                    Stock actuel : {ligne.stock_actuel} boîtes
                  </Text>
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
                  <Text style={s.fieldLabel}>Prix achat HT *</Text>
                  <TextInput
                    style={[s.smallInput, !ligne.prix_achat && { borderColor: COLORS.warning }]}
                    value={ligne.prix_achat}
                    onChangeText={v => updateLigne(ligne.id, 'prix_achat', v)}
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

              {ligne.prixInfos && ligne.prixInfos.source === 'fournisseur_exact' && (
                <View style={s.prixDetails}>
                  <Text style={s.detailText}>
                    Dernier achat : {ligne.prixInfos.derniere_commande} · {ligne.prixInfos.nb_commandes} commande(s)
                  </Text>
                  {ligne.prixInfos.prix_min_ht && (
                    <Text style={s.detailText}>
                      Fourchette : {format(ligne.prixInfos.prix_min_ht)} – {format(ligne.prixInfos.prix_max_ht)}
                    </Text>
                  )}
                </View>
              )}

              {ligne.prixInfos && ligne.prixInfos.source === 'aucun' && (
                <Text style={s.detailTextWarning}>Premier achat — le prix sera mémorisé</Text>
              )}

              {marge !== null && (
                <View style={s.margeRow}>
                  <View style={s.margePVBox}>
                    <Text style={s.margePVLabel}>PV actuel</Text>
                    <Text style={s.margePVVal}>{format(ligne.prix_vente!)}</Text>
                  </View>
                  <View style={[s.margeBadge, { backgroundColor: couleurMarge(marge) + '20' }]}>
                    <Ionicons name="trending-up" size={12} color={couleurMarge(marge)} />
                    <Text style={[s.margeBadgeText, { color: couleurMarge(marge) }]}>
                      Marge : {marge}%
                    </Text>
                  </View>
                  {marge < 15 && (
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

        {/* ── Totaux ── */}
        {lignes.length > 0 && (
          <View style={s.totauxCard}>
            <Text style={s.totauxTitle}>Résumé de l'entrée</Text>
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
                    Marge brute globale : {margeGlobale}%
                  </Text>
                  <Text style={s.margeGlobaleNote}>
                    {margeGlobale >= 30 ? '✅ Bonne' : margeGlobale >= 15 ? '⚠️ Correcte' : '❌ Faible'}
                  </Text>
                </View>
              </>
            )}
          </View>
        )}

        {/* ── Notes ── */}
        <Text style={s.label}>Notes</Text>
        <TextInput
          style={[s.input, { height: 72, textAlignVertical: 'top' }]}
          placeholder="Informations complémentaires..."
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        {/* ── Bouton principal ── */}
        <TouchableOpacity
          style={[s.saveBottomBtn, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="save-outline" size={20} color="#fff" />
              <Text style={s.saveBottomText}>Enregistrer toutes les entrées</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Modal d'ajout de produit avec prix auto + rafraîchissement ── */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>Ajouter un produit</Text>
            {tempProduit && (
              <>
                <Text style={s.modalSubtitle}>{tempProduit.nom}</Text>
                <Text style={s.modalLabel}>Quantité (boîtes)</Text>
                <TextInput
                  style={s.input}
                  value={tempQuantite}
                  onChangeText={setTempQuantite}
                  keyboardType="number-pad"
                  placeholder="1"
                />
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={s.modalLabel}>Prix d'achat unitaire HT</Text>
                  {selectedFournisseur && (
                    <TouchableOpacity onPress={refreshPrix} disabled={loadingPrix}>
                      <Ionicons name="refresh-outline" size={20} color={COLORS.primary} />
                    </TouchableOpacity>
                  )}
                </View>
                <TextInput
                  style={[s.input, loadingPrix && { backgroundColor: COLORS.grayLight }]}
                  value={tempPrix}
                  onChangeText={setTempPrix}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  editable={!loadingPrix}
                />
                {loadingPrix && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <ActivityIndicator size="small" color={COLORS.primary} />
                    <Text style={{ fontSize: 12, color: COLORS.gray }}>Chargement du prix...</Text>
                  </View>
                )}
                {tempPrixInfos && tempPrixInfos.source === 'fournisseur_exact' && (
                  <View style={s.prixDetails}>
                    <Text style={s.detailText}>
                      Dernier achat : {tempPrixInfos.derniere_commande} · {tempPrixInfos.nb_commandes} commande(s)
                    </Text>
                    {tempPrixInfos.prix_min_ht && (
                      <Text style={s.detailText}>
                        Fourchette : {format(tempPrixInfos.prix_min_ht)} – {format(tempPrixInfos.prix_max_ht)}
                      </Text>
                    )}
                  </View>
                )}
                {tempPrixInfos && tempPrixInfos.source === 'prix_global' && (
                  <Text style={s.detailTextWarning}>
                    Prix global du produit (aucun prix spécifique chez ce fournisseur)
                  </Text>
                )}
                {tempPrixInfos && tempPrixInfos.source === 'aucun' && (
                  <Text style={s.detailTextWarning}>
                    Aucun prix connu — saisissez‑le, il sera mémorisé pour ce fournisseur
                  </Text>
                )}
                <View style={s.modalButtons}>
                  <TouchableOpacity
                    style={[s.modalBtn, s.cancelBtn]}
                    onPress={() => setShowAddModal(false)}
                  >
                    <Text style={{ color: COLORS.gray }}>Annuler</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.modalBtn, s.saveBtn]}
                    onPress={handleAddFromModal}
                  >
                    <Text style={{ color: '#fff', fontWeight: '600' }}>Ajouter</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles (inchangés, identiques à la version précédente) ──
const s = StyleSheet.create({
  centered:         { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:            { fontSize: 15, fontWeight: '700', color: COLORS.secondary, flex: 1, marginHorizontal: 8 },
  saveText:         { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  body:             { padding: 16, paddingBottom: 40 },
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
  typeSelector:     { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  typeChip:         { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  typeChipActive:   { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  typeChipText:     { fontSize: 11, color: COLORS.gray, textTransform: 'capitalize' },
  typeChipTextActive: { color: '#fff', fontWeight: '600' },
  ligneCard:        { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1, borderLeftWidth: 3, borderLeftColor: COLORS.info },
  ligneHeader:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  ligneNom:         { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  ligneStock:       { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  ligneFields:      { flexDirection: 'row', alignItems: 'flex-end' },
  fieldLabel:       { fontSize: 11, color: COLORS.gray, marginBottom: 4 },
  smallInput:       { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 6, padding: 8, fontSize: 14, color: COLORS.secondary },
  ligneTotal:       { fontSize: 14, fontWeight: '700', color: COLORS.info, paddingBottom: 8 },
  prixDetails:      { marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: COLORS.grayLight },
  detailText:       { fontSize: 11, color: COLORS.gray, marginBottom: 2 },
  detailTextWarning:{ fontSize: 11, color: COLORS.warning, marginBottom: 2 },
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
  modalOverlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent:     { backgroundColor: '#fff', borderRadius: 16, padding: 20, width: '85%' },
  modalTitle:       { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 8 },
  modalSubtitle:    { fontSize: 13, color: COLORS.gray, marginBottom: 16 },
  modalLabel:       { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  modalButtons:     { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 8 },
  modalBtn:         { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtn:        { borderWidth: 1, borderColor: COLORS.border },
  saveBtn:          { backgroundColor: COLORS.primary },
});