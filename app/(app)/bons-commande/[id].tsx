// app/(app)/bons-commande/[id].tsx — Pharmy-C v4.3

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput, Modal, Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons }              from '@expo/vector-icons';
import DateTimePicker            from '@react-native-community/datetimepicker';
import { bonCommandeService }    from '../../../src/services/bonCommandeService';
import { fournisseurService }    from '../../../src/services/fournisseurService';
import { produitService }        from '../../../src/services/produitService';
import { prixFournisseurService } from '../../../src/services/prixFournisseurService';
import { BonCommande, LigneBonCommande, Fournisseur, Produit } from '../../../src/types';
import { formatDate }            from '../../../src/utils/formatters';
import { StatutBadge }           from '../../../src/components/shared/StatutBadge';
import { COLORS }                from '../../../src/constants/colors';
import { parseId }               from '../../../src/utils/parseId';
import { useDevise }             from '../../../src/context/DeviseContext';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';

// ─── Types ───────────────────────────────────────────────────
interface LigneEdit {
  id:          number;
  id_produit:  number;
  produit_nom: string;
  quantite:    string;
  prix_ht:     string;
  prix_vente?: number;  // pour calcul marge
}

// ─── Helpers ─────────────────────────────────────────────────
function formatDateAffichage(d: Date | null): string {
  if (!d) return 'Non définie';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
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
export default function BonCommandeDetailScreen() {
  const router = useRouter();
  
  const { id }     = useLocalSearchParams<{ id: string }>();
  const numericId  = parseId(id);
  const { format } = useDevise();

  // ── État principal ────────────────────────────────────────
  const [bc,          setBc]          = useState<BonCommande | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [receiving,   setReceiving]   = useState(false);
  const [qtesRecues,  setQtesRecues]  = useState<Record<number, string>>({});

  // ── État édition ─────────────────────────────────────────
  const [editing,          setEditing]          = useState(false);
  const [editLignes,       setEditLignes]       = useState<LigneEdit[]>([]);
  const [editTva,          setEditTva]          = useState('0');
  const [editNotes,        setEditNotes]        = useState('');
  const [editFournisseur,  setEditFournisseur]  = useState<Fournisseur | null>(null);
  const [fournisseurs,     setFournisseurs]     = useState<Fournisseur[]>([]);
  const [produits,         setProduits]         = useState<Produit[]>([]);
  const [editFSearch,      setEditFSearch]      = useState('');
  const [editPSearch,      setEditPSearch]      = useState('');
  const [savingEdit,       setSavingEdit]       = useState(false);
  const [nextEditId,       setNextEditId]       = useState(1);
  const [loadingPrix,      setLoadingPrix]      = useState(false);

  // FIX #1 : DateTimePicker
  const [editDateLivraison, setEditDateLivraison] = useState<Date | null>(null);
  const [showDatePicker,    setShowDatePicker]    = useState(false);

  // ── Chargement BC ─────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      const res = await bonCommandeService.getBonCommande(numericId!);
      const data: BonCommande = (res as any)?.data ?? res;
      setBc(data);
      const init: Record<number, string> = {};
      (data.lignes || []).forEach((l: LigneBonCommande) => {
        init[l.id] = String(Math.max(0, l.quantite_commandee - l.quantite_recue));
      });
      setQtesRecues(init);
    } catch {
      Alert.alert('Erreur', 'Bon de commande introuvable');
      router.back();
    } finally {
      setLoading(false);
    }
  }, [numericId]);

  useEffect(() => {
    if (!numericId) { router.back(); return; }
    load();
  }, [numericId]);

  // ── Ouvrir modal édition ──────────────────────────────────
  const handleOpenEdit = async () => {
    if (!bc) return;
    if (fournisseurs.length === 0) {
      const [fRes, pRes] = await Promise.all([
        fournisseurService.getFournisseurs(),
        produitService.getProduits(),
      ]);
      setFournisseurs((fRes as any)?.data ?? fRes ?? []);
      setProduits((pRes as any)?.data ?? pRes ?? []);
    }

    setEditLignes(bc.lignes.map(l => ({
      id:          l.id,
      id_produit:  l.id_produit,
      produit_nom: l.produit_nom || `Produit #${l.id_produit}`,
      quantite:    String(l.quantite_commandee),
      prix_ht:     String(l.prix_unitaire_ht),
    })));

    setEditTva(String(bc.taux_tva || 0));

    // FIX #1 : convertir la date string en objet Date
    if (bc.date_livraison_prevue) {
      const d = new Date(String(bc.date_livraison_prevue).split('T')[0]);
      setEditDateLivraison(isNaN(d.getTime()) ? null : d);
    } else {
      setEditDateLivraison(null);
    }

    setEditNotes(bc.notes || '');
    setNextEditId(bc.lignes.length + 1);
    setEditing(true);
  };

  // AJOUT #2 : charger prix fournisseur quand on change de fournisseur
  const chargerPrixFournisseur = useCallback(async (
    idFournisseur: number,
    lignes: LigneEdit[],
  ) => {
    if (!idFournisseur || lignes.length === 0) return;
    setLoadingPrix(true);
    try {
      const updatedLignes = await Promise.all(
        lignes.map(async l => {
          try {
            const res  = await prixFournisseurService.lookup(l.id_produit, idFournisseur);
            const data = (res as any)?.data ?? res;
            if (data.prix_ht && data.prix_ht > 0) {
              return { ...l, prix_ht: String(data.prix_ht) };
            }
          } catch {}
          return l;
        })
      );
      setEditLignes(updatedLignes);
    } finally {
      setLoadingPrix(false);
    }
  }, []);

  // AJOUT #2 : quand on sélectionne un nouveau fournisseur en édition
  const handleSelectEditFournisseur = async (f: Fournisseur) => {
    setEditFournisseur(f);
    setEditFSearch('');
    await chargerPrixFournisseur(f.id, editLignes);
  };

  // AJOUT #2 : quand on ajoute un produit en édition
  const handleAddEditProduit = async (p: Produit) => {
    const idFournisseur = editFournisseur?.id ?? bc?.id_fournisseur;
    let prixHT = '';

    if (idFournisseur) {
      try {
        const res  = await prixFournisseurService.lookup(p.id, idFournisseur);
        const data = (res as any)?.data ?? res;
        if (data.prix_ht && data.prix_ht > 0) prixHT = String(data.prix_ht);
      } catch {}
    }
    if (!prixHT) {
      const pa = parseFloat(String((p as any).prix_achat || 0));
      if (pa > 0) prixHT = String(pa);
    }

    setEditLignes(ls => [...ls, {
      id:          nextEditId,
      id_produit:  p.id,
      produit_nom: p.nom,
      quantite:    '1',
      prix_ht:     prixHT,
      prix_vente:  Number(p.prix_vente),
    }]);
    setNextEditId(n => n + 1);
    setEditPSearch('');
  };

  // ── Sauvegarder édition ───────────────────────────────────
  const handleSaveEdit = async () => {
    if (!bc || editLignes.length === 0) {
      Alert.alert('Erreur', 'Ajoutez au moins un produit');
      return;
    }
    const invalid = editLignes.find(l => !l.prix_ht || parseFloat(l.prix_ht) <= 0);
    if (invalid) {
      Alert.alert('Prix manquant', `Saisissez le prix HT pour : ${invalid.produit_nom}`);
      return;
    }
    setSavingEdit(true);
    try {
      const payload: any = {
        taux_tva:              parseFloat(editTva) || 0,
        date_livraison_prevue: editDateLivraison
          ? editDateLivraison.toISOString().split('T')[0]
          : undefined,
        notes: editNotes || undefined,
        lignes: editLignes.map(l => ({
          id_produit:         l.id_produit,
          quantite_commandee: parseInt(l.quantite) || 1,
          prix_unitaire_ht:   parseFloat(l.prix_ht),
        })),
      };
      if (editFournisseur) payload.id_fournisseur = editFournisseur.id;

      await bonCommandeService.updateBonCommande(bc.id, payload);
      setEditing(false);
      load();
      Alert.alert('✅', 'Brouillon mis à jour !');
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur modification');
    } finally {
      setSavingEdit(false);
    }
  };

  // ── Actions BC ────────────────────────────────────────────
  const handleSupprimer = () => {
    Alert.alert('Supprimer', 'Supprimer définitivement ce brouillon ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive', onPress: async () => {
          try {
            await bonCommandeService.deleteBonCommande(bc!.id);
            Alert.alert('Supprimé', 'Brouillon supprimé.');
            router.back();
          } catch (e: any) {
            Alert.alert('Erreur', e.response?.data?.detail || 'Erreur suppression');
          }
        },
      },
    ]);
  };

  const handleEnvoyer = () => {
    Alert.alert('Envoyer', 'Marquer ce bon comme envoyé au fournisseur ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Envoyer', onPress: async () => {
          try { await bonCommandeService.envoyerBC(bc!.id); load(); }
          catch (e: any) { Alert.alert('Erreur', e.response?.data?.detail || 'Erreur'); }
        },
      },
    ]);
  };

  const handleReceptionner = async () => {
    if (!bc) return;
    const lignes = bc.lignes
      .filter(l => parseInt(qtesRecues[l.id] || '0') > 0)
      .map(l => ({ id_ligne: l.id, quantite_recue: parseInt(qtesRecues[l.id] || '0') }));

    if (lignes.length === 0) { Alert.alert('Info', 'Saisissez les quantités reçues.'); return; }

    Alert.alert(
      'Réception',
      `Réceptionner ${lignes.length} ligne(s) ?\nLes stocks et les prix d'achat seront mis à jour automatiquement.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer', onPress: async () => {
            setReceiving(true);
            try {
              const res = await bonCommandeService.receptionnerBC(bc.id, {
                lignes,
                date_livraison_reelle: new Date().toISOString().split('T')[0],
              });
              const data = (res as any)?.data ?? res;
              Alert.alert(
                '✅ Réception enregistrée',
                `${data.message || 'Stocks mis à jour.'}\n${data.entrees_stock_crees || 0} entrée(s) créée(s).`,
              );
              load();
            } catch (e: any) {
              Alert.alert('Erreur', e.response?.data?.detail || 'Erreur');
            } finally { setReceiving(false); }
          },
        },
      ]
    );
  };

  const handleAnnuler = () => {
    Alert.alert('Annuler', 'Annuler ce bon de commande ?', [
      { text: 'Non', style: 'cancel' },
      {
        text: 'Oui', style: 'destructive', onPress: async () => {
          try { await bonCommandeService.annulerBC(bc!.id); load(); }
          catch (e: any) { Alert.alert('Erreur', e.response?.data?.detail || 'Erreur'); }
        },
      },
    ]);
  };

  // AJOUT #4 : resync prix post-réception
  const handleSyncPrix = async () => {
    if (!bc) return;
    try {
      await prixFournisseurService.syncDepuisBC(bc.id);
      Alert.alert('✅', 'Prix d\'achat resynchronisés depuis ce bon.');
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Impossible de synchroniser');
    }
  };

  if (loading || !bc) return (
    <View style={bcd.centered}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );

  const canEnvoyer   = bc.statut === 'brouillon';
  const canEditer    = bc.statut === 'brouillon';
  const canReception = ['envoye', 'partiellement_recu'].includes(bc.statut);
  const canAnnuler   = !['recu', 'annule'].includes(bc.statut);
  const canSyncPrix  = ['recu', 'partiellement_recu'].includes(bc.statut);

  // Filtres modal édition
  const filtEditF = editFSearch.trim()
    ? fournisseurs.filter(f => f.nom.toLowerCase().includes(editFSearch.toLowerCase())).slice(0, 5)
    : [];
  const filtEditP = editPSearch.trim()
    ? produits.filter(p =>
        p.nom.toLowerCase().includes(editPSearch.toLowerCase()) &&
        !editLignes.find(l => l.id_produit === p.id)
      ).slice(0, 5)
    : [];

  // Totaux édition + marges
  const editTotalHT  = editLignes.reduce((s, l) =>
    s + (parseFloat(l.quantite) || 0) * (parseFloat(l.prix_ht) || 0), 0
  );
  const editTauxTva  = parseFloat(editTva) || 0;
  const editTotalTTC = editTotalHT * (1 + editTauxTva / 100);

  // ════════════════════════════════════════════════════════
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>

      {/* ── Header ── */}
      <View style={bcd.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={bcd.headerCenter}>
          <Text style={bcd.code}>{bc.code}</Text>
          <StatutBadge statut={bc.statut} />
        </View>
        {canEditer ? (
          <TouchableOpacity onPress={handleOpenEdit} style={bcd.editHeaderBtn}>
            <Ionicons name="create-outline" size={22} color={COLORS.primary} />
          </TouchableOpacity>
        ) : <View style={{ width: 30 }} />}
      </View>

      <ScrollView contentContainerStyle={bcd.body}>

        {/* ── Résumé ── */}
        <View style={bcd.summaryCard}>
          <Text style={bcd.fournisseur}>
            {bc.fournisseur_nom || `Fournisseur #${bc.id_fournisseur}`}
          </Text>

          <View style={bcd.datesRow}>
            <View style={bcd.dateItem}>
              <Text style={bcd.dateLabel}>Commandé</Text>
              <Text style={bcd.dateVal}>{formatDate(bc.date_commande)}</Text>
            </View>
            {bc.date_livraison_prevue && (
              <View style={bcd.dateItem}>
                <Text style={bcd.dateLabel}>Livraison prévue</Text>
                <Text style={bcd.dateVal}>{formatDate(bc.date_livraison_prevue)}</Text>
              </View>
            )}
            {bc.date_livraison_reelle && (
              <View style={bcd.dateItem}>
                <Text style={bcd.dateLabel}>Livraison réelle</Text>
                <Text style={[bcd.dateVal, { color: COLORS.primary }]}>
                  {formatDate(bc.date_livraison_reelle)}
                </Text>
              </View>
            )}
          </View>

          <View style={bcd.montantsRow}>
            <View style={bcd.montantItem}>
              <Text style={bcd.montantLabel}>Total HT</Text>
              <Text style={bcd.montantVal}>{format(bc.total_ht)}</Text>
            </View>
            {bc.taux_tva > 0 && (
              <View style={bcd.montantItem}>
                <Text style={bcd.montantLabel}>{`TVA ${bc.taux_tva}%`}</Text>
                <Text style={bcd.montantVal}>{format(Number(bc.total_ttc) - Number(bc.total_ht))}</Text>
              </View>
            )}
            <View style={bcd.montantItem}>
              <Text style={bcd.montantLabel}>Total TTC</Text>
              <Text style={[bcd.montantVal, { color: COLORS.primary, fontWeight: 'bold' }]}>
                {format(bc.total_ttc)}
              </Text>
            </View>
          </View>

          {!!bc.notes && (
            <Text style={bcd.notes}>{`📝 ${bc.notes}`}</Text>
          )}
        </View>

        {/* ── Lignes ── */}
        <Text style={bcd.sectionTitle}>{`Articles commandés (${bc.lignes.length})`}</Text>
        {bc.lignes.map(ligne => {
          const progress = ligne.quantite_commandee > 0
            ? ligne.quantite_recue / ligne.quantite_commandee
            : 0;
          const restant = ligne.quantite_commandee - ligne.quantite_recue;
          return (
            <View key={ligne.id} style={bcd.ligneCard}>
              <View style={bcd.ligneTop}>
                <Text style={bcd.ligneNom} numberOfLines={1}>
                  {ligne.produit_nom || `Produit #${ligne.id_produit}`}
                </Text>
                <Text style={bcd.lignePrix}>{format(ligne.prix_unitaire_ht)}/bt</Text>
              </View>

              {/* Barre progression */}
              <View style={bcd.ligneProgress}>
                <View style={bcd.progressBar}>
                  <View style={[bcd.progressFill, { width: `${Math.round(progress * 100)}%` as any }]} />
                </View>
                <Text style={bcd.progressText}>
                  {`${ligne.quantite_recue}/${ligne.quantite_commandee} reçu`}
                </Text>
              </View>

              {/* Champ quantité reçue */}
              {canReception && restant > 0 && (
                <View style={bcd.recepRow}>
                  <Text style={bcd.recepLabel}>{`Reçu maintenant (max ${restant}) :`}</Text>
                  <TextInput
                    style={bcd.recepInput}
                    value={qtesRecues[ligne.id] || ''}
                    onChangeText={v => setQtesRecues(q => ({ ...q, [ligne.id]: v }))}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder="0"
                  />
                </View>
              )}

              {/* Total ligne */}
              <Text style={bcd.ligneTotal}>
                {format(ligne.quantite_commandee * Number(ligne.prix_unitaire_ht))}
              </Text>
            </View>
          );
        })}

        {/* ── Actions ── */}
        <View style={bcd.actionsCol}>
          {canEditer && (
            <TouchableOpacity style={[bcd.actionBtn, { backgroundColor: COLORS.primary }]} onPress={handleOpenEdit}>
              <Ionicons name="create-outline" size={18} color="#fff" />
              <Text style={bcd.actionBtnText}>Modifier le brouillon</Text>
            </TouchableOpacity>
          )}
          {canEnvoyer && (
            <TouchableOpacity style={[bcd.actionBtn, { backgroundColor: COLORS.info }]} onPress={handleEnvoyer}>
              <Ionicons name="send-outline" size={18} color="#fff" />
              <Text style={bcd.actionBtnText}>Marquer comme envoyé</Text>
            </TouchableOpacity>
          )}
          {canReception && (
            <TouchableOpacity
              style={[bcd.actionBtn, { backgroundColor: '#16a34a' }]}
              onPress={handleReceptionner}
              disabled={receiving}
            >
              {receiving
                ? <ActivityIndicator color="#fff" size="small" />
                : <>
                    <Ionicons name="checkmark-done-outline" size={18} color="#fff" />
                    <Text style={bcd.actionBtnText}>Confirmer réception</Text>
                  </>
              }
            </TouchableOpacity>
          )}
          {/* AJOUT #4 : sync prix post-réception */}
          {canSyncPrix && (
            <TouchableOpacity
              style={[bcd.actionBtn, { backgroundColor: '#7c3aed' }]}
              onPress={handleSyncPrix}
            >
              <Ionicons name="sync-outline" size={18} color="#fff" />
              <Text style={bcd.actionBtnText}>Resync prix d'achat</Text>
            </TouchableOpacity>
          )}
          {canAnnuler && (
            <TouchableOpacity
              style={[bcd.actionBtn, { borderWidth: 1.5, borderColor: COLORS.danger, backgroundColor: '#fff' }]}
              onPress={handleAnnuler}
            >
              <Ionicons name="close-circle-outline" size={18} color={COLORS.danger} />
              <Text style={[bcd.actionBtnText, { color: COLORS.danger }]}>Annuler ce bon</Text>
            </TouchableOpacity>
          )}
          {canEditer && (
            <TouchableOpacity
              style={[bcd.actionBtn, { borderWidth: 1.5, borderColor: COLORS.danger, backgroundColor: '#fff' }]}
              onPress={handleSupprimer}
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              <Text style={[bcd.actionBtnText, { color: COLORS.danger }]}>Supprimer le brouillon</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* ══════════════════════════════════════════════════════
          MODAL D'ÉDITION
      ══════════════════════════════════════════════════════ */}
      <Modal visible={editing} animationType="slide">
        <View style={{ flex: 1, backgroundColor: COLORS.background }}>

          {/* Header modal */}
          <View style={bcd.modalHeader}>
            <TouchableOpacity onPress={() => setEditing(false)}>
              <Ionicons name="close" size={24} color={COLORS.secondary} />
            </TouchableOpacity>
            <Text style={bcd.modalTitle}>Modifier le brouillon</Text>
            <TouchableOpacity onPress={handleSaveEdit} disabled={savingEdit}>
              {savingEdit
                ? <ActivityIndicator color={COLORS.primary} size="small" />
                : <Text style={bcd.modalSave}>Enregistrer</Text>
              }
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={bcd.modalBody} keyboardShouldPersistTaps="handled">

            {/* ── Fournisseur ── */}
            <Text style={bcd.editSection}>Fournisseur</Text>
            {editFournisseur ? (
              <View style={bcd.selectedBox}>
                <Text style={bcd.selectedNom}>{editFournisseur.nom}</Text>
                <TouchableOpacity onPress={() => setEditFournisseur(null)}>
                  <Ionicons name="close-circle" size={20} color={COLORS.gray} />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={bcd.currentFournisseur}>
                <Ionicons name="business-outline" size={16} color={COLORS.primary} />
                <Text style={bcd.currentFournisseurText}>
                  {bc.fournisseur_nom} (actuel)
                </Text>
                <TouchableOpacity onPress={() => setEditFSearch(' ')}>
                  <Text style={{ fontSize: 12, color: COLORS.primary }}>Changer</Text>
                </TouchableOpacity>
              </View>
            )}

            {editFSearch.trim().length > 0 && (
              <>
                <TextInput
                  style={bcd.editInput}
                  placeholder="Rechercher fournisseur..."
                  value={editFSearch}
                  onChangeText={setEditFSearch}
                  autoFocus
                />
                {filtEditF.length > 0 && (
                  <View style={bcd.editDropList}>
                    {filtEditF.map(f => (
                      <TouchableOpacity
                        key={f.id}
                        style={bcd.editDropItem}
                        onPress={() => handleSelectEditFournisseur(f)}
                      >
                        <Text style={bcd.editDropText}>{f.nom}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </>
            )}

            {/* Indicateur chargement prix */}
            {loadingPrix && (
              <View style={bcd.prixLoadingRow}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={bcd.prixLoadingText}>Chargement des prix fournisseur...</Text>
              </View>
            )}

            {/* ── Date livraison — FIX #1 DateTimePicker ── */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Text style={bcd.editLabel}>Date de livraison prévue</Text>
                <TouchableOpacity
                  style={bcd.dateBtn}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Ionicons name="calendar-outline" size={16} color={COLORS.primary} />
                  <Text style={[bcd.dateBtnText, !editDateLivraison && { color: COLORS.gray }]}>
                    {formatDateAffichage(editDateLivraison)}
                  </Text>
                  {editDateLivraison && (
                    <TouchableOpacity onPress={() => setEditDateLivraison(null)}>
                      <Ionicons name="close-circle" size={14} color={COLORS.gray} />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              </View>
              <View style={{ width: 80 }}>
                <Text style={bcd.editLabel}>TVA (%)</Text>
                <TextInput
                  style={bcd.editInput}
                  placeholder="0"
                  value={editTva}
                  onChangeText={setEditTva}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {/* DateTimePicker Android */}
            {showDatePicker && Platform.OS === 'android' && (
              <DateTimePicker
                value={editDateLivraison ?? new Date()}
                mode="date"
                minimumDate={new Date()}
                display="default"
                onChange={(_, selected) => {
                  setShowDatePicker(false);
                  if (selected) setEditDateLivraison(selected);
                }}
              />
            )}

            {/* DateTimePicker iOS modal */}
            {showDatePicker && Platform.OS === 'ios' && (
              <Modal transparent animationType="slide">
                <View style={bcd.iosPickerOverlay}>
                  <View style={bcd.iosPickerBox}>
                    <View style={bcd.iosPickerHeader}>
                      <Text style={bcd.iosPickerTitle}>Date de livraison</Text>
                      <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                        <Text style={bcd.iosPickerDone}>Confirmer</Text>
                      </TouchableOpacity>
                    </View>
                    <DateTimePicker
                      value={editDateLivraison ?? new Date()}
                      mode="date"
                      minimumDate={new Date()}
                      display="spinner"
                      locale="fr-FR"
                      onChange={(_, selected) => {
                        if (selected) setEditDateLivraison(selected);
                      }}
                    />
                  </View>
                </View>
              </Modal>
            )}

            {/* ── Articles ── */}
            <Text style={[bcd.editSection, { marginTop: 16 }]}>Articles</Text>
            <TextInput
              style={bcd.editInput}
              placeholder="Ajouter un produit..."
              value={editPSearch}
              onChangeText={setEditPSearch}
            />
            {filtEditP.length > 0 && (
              <View style={bcd.editDropList}>
                {filtEditP.map(p => (
                  <TouchableOpacity
                    key={p.id}
                    style={bcd.editDropItem}
                    onPress={() => handleAddEditProduit(p)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={bcd.editDropText}>{p.nom}</Text>
                      <Text style={{ fontSize: 11, color: COLORS.gray }}>
                        {`Stock: ${p.stock_boite} bt · PV: ${format(p.prix_vente)}`}
                      </Text>
                    </View>
                    <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Lignes éditables */}
            {editLignes.map(l => {
              const prixHT = parseFloat(l.prix_ht) || 0;
              const marge  = l.prix_vente ? calculerMarge(prixHT, l.prix_vente) : null;
              return (
                <View key={l.id} style={bcd.editLigneCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={bcd.editLigneNom} numberOfLines={1}>{l.produit_nom}</Text>
                    <TouchableOpacity onPress={() => setEditLignes(ls => ls.filter(x => x.id !== l.id))}>
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={bcd.editLabel}>Qté (bt)</Text>
                      <TextInput
                        style={bcd.editSmallInput}
                        value={l.quantite}
                        onChangeText={v => setEditLignes(ls => ls.map(x => x.id === l.id ? { ...x, quantite: v } : x))}
                        keyboardType="number-pad"
                      />
                    </View>
                    <View style={{ flex: 2 }}>
                      {/* AJOUT #3 : label PA */}
                      <Text style={bcd.editLabel}>Prix achat HT</Text>
                      <TextInput
                        style={[bcd.editSmallInput, !l.prix_ht && { borderColor: COLORS.warning }]}
                        value={l.prix_ht}
                        onChangeText={v => setEditLignes(ls => ls.map(x => x.id === l.id ? { ...x, prix_ht: v } : x))}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                      />
                    </View>
                    <View style={{ flex: 1.5, justifyContent: 'flex-end' }}>
                      <Text style={bcd.editTotal}>
                        {format((parseFloat(l.quantite) || 0) * prixHT)}
                      </Text>
                    </View>
                  </View>

                  {/* AJOUT #3 : marge par ligne */}
                  {marge !== null && prixHT > 0 && (
                    <View style={[bcd.margeLigneRow, { borderColor: couleurMarge(marge) + '40' }]}>
                      <Ionicons name="trending-up" size={11} color={couleurMarge(marge)} />
                      <Text style={[bcd.margeLigneText, { color: couleurMarge(marge) }]}>
                        {`Marge : ${marge}%`}
                      </Text>
                      {l.prix_vente && (
                        <Text style={bcd.margeLigneSub}>{`PV ${format(l.prix_vente)}`}</Text>
                      )}
                    </View>
                  )}
                </View>
              );
            })}

            {/* Totaux modal */}
            {editLignes.length > 0 && (
              <View style={bcd.editTotauxCard}>
                <View style={bcd.editTotauxRow}>
                  <Text style={{ color: COLORS.gray }}>Total achat HT</Text>
                  <Text style={{ color: COLORS.secondary, fontWeight: '600' }}>{format(editTotalHT)}</Text>
                </View>
                {editTauxTva > 0 && (
                  <View style={[bcd.editTotauxRow, { marginTop: 4 }]}>
                    <Text style={{ color: COLORS.gray }}>{`TVA ${editTauxTva}%`}</Text>
                    <Text style={{ color: COLORS.secondary }}>{format(editTotalTTC - editTotalHT)}</Text>
                  </View>
                )}
                <View style={[bcd.editTotauxRow, { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.grayLight }]}>
                  <Text style={{ fontWeight: '700', fontSize: 15, color: COLORS.secondary }}>Total TTC</Text>
                  <Text style={{ fontWeight: 'bold', fontSize: 17, color: COLORS.primary }}>{format(editTotalTTC)}</Text>
                </View>
              </View>
            )}

            {/* Notes */}
            <Text style={bcd.editLabel}>Notes</Text>
            <TextInput
              style={[bcd.editInput, { height: 70, textAlignVertical: 'top' }]}
              value={editNotes}
              onChangeText={setEditNotes}
              multiline
              placeholder="Notes..."
            />

            <TouchableOpacity
              style={[bcd.editSaveBtn, savingEdit && { opacity: 0.7 }]}
              onPress={handleSaveEdit}
              disabled={savingEdit}
            >
              {savingEdit
                ? <ActivityIndicator color="#fff" size="small" />
                : <>
                    <Ionicons name="save-outline" size={18} color="#fff" />
                    <Text style={bcd.editSaveBtnText}>Enregistrer les modifications</Text>
                  </>
              }
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────
const bcd = StyleSheet.create({
  centered:          { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:            { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerCenter:      { alignItems: 'center', gap: 4, flex: 1 },
  code:              { fontSize: 15, fontWeight: '700', color: COLORS.secondary },
  editHeaderBtn:     { padding: 4 },
  body:              { padding: 16, paddingBottom: 30 },

  // Résumé
  summaryCard:       { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, elevation: 2 },
  fournisseur:       { fontSize: 18, fontWeight: '700', color: COLORS.secondary, marginBottom: 12 },
  datesRow:          { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 12 },
  dateItem:          {},
  dateLabel:         { fontSize: 11, color: COLORS.gray },
  dateVal:           { fontSize: 13, fontWeight: '600', color: COLORS.secondary },
  montantsRow:       { flexDirection: 'row', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: COLORS.grayLight, paddingTop: 12 },
  montantItem:       { alignItems: 'center' },
  montantLabel:      { fontSize: 11, color: COLORS.gray, marginBottom: 3 },
  montantVal:        { fontSize: 15, color: COLORS.secondary },
  notes:             { fontSize: 13, color: COLORS.gray, marginTop: 10, fontStyle: 'italic' },

  // Lignes
  sectionTitle:      { fontSize: 12, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  ligneCard:         { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1 },
  ligneTop:          { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  ligneNom:          { fontSize: 14, fontWeight: '600', color: COLORS.secondary, flex: 1 },
  lignePrix:         { fontSize: 13, color: COLORS.gray },
  ligneTotal:        { fontSize: 12, color: COLORS.primary, fontWeight: '600', marginTop: 4 },
  ligneProgress:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBar:       { flex: 1, height: 6, backgroundColor: COLORS.grayLight, borderRadius: 3, overflow: 'hidden' },
  progressFill:      { height: '100%', backgroundColor: COLORS.primary, borderRadius: 3 },
  progressText:      { fontSize: 11, color: COLORS.gray, minWidth: 70 },
  recepRow:          { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  recepLabel:        { fontSize: 12, color: COLORS.secondary, flex: 1 },
  recepInput:        { width: 60, borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: 8, padding: 6, fontSize: 16, fontWeight: '600', textAlign: 'center', color: COLORS.secondary },

  // Actions
  actionsCol:        { gap: 10, marginTop: 8, marginBottom: 30 },
  actionBtn:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 12, backgroundColor: '#fff' },
  actionBtnText:     { color: '#fff', fontSize: 15, fontWeight: '600' },

  // Modal
  modalHeader:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalTitle:        { fontSize: 16, fontWeight: '700', color: COLORS.secondary, flex: 1, textAlign: 'center' },
  modalSave:         { fontSize: 15, color: COLORS.primary, fontWeight: '600' },
  modalBody:         { padding: 16, paddingBottom: 40 },
  editSection:       { fontSize: 11, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  editLabel:         { fontSize: 12, color: COLORS.gray, marginBottom: 4 },
  editInput:         { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 8, padding: 11, fontSize: 14, backgroundColor: '#fff', marginBottom: 8, color: COLORS.secondary },
  selectedBox:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 8, padding: 12, marginBottom: 8 },
  selectedNom:       { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  currentFournisseur:{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.primaryLight, borderRadius: 8, padding: 10, marginBottom: 8 },
  currentFournisseurText: { flex: 1, fontSize: 14, color: COLORS.secondary },
  editDropList:      { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, maxHeight: 160, overflow: 'hidden', marginBottom: 8, backgroundColor: '#fff' },
  editDropItem:      { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  editDropText:      { fontSize: 14, color: COLORS.secondary, flex: 1 },

  // FIX #1 : date button
  dateBtn:           { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#fff', marginBottom: 8 },
  dateBtnText:       { flex: 1, fontSize: 14, color: COLORS.secondary, fontWeight: '500' },

  // iOS picker
  iosPickerOverlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  iosPickerBox:      { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingBottom: 20 },
  iosPickerHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  iosPickerTitle:    { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  iosPickerDone:     { fontSize: 15, color: COLORS.primary, fontWeight: '700' },

  // Chargement prix
  prixLoadingRow:    { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, marginBottom: 8 },
  prixLoadingText:   { fontSize: 12, color: COLORS.primary, fontStyle: 'italic' },

  // AJOUT #3 : marge ligne
  margeLigneRow:     { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingTop: 6, borderTopWidth: 1, flexWrap: 'wrap' },
  margeLigneText:    { fontSize: 11, fontWeight: '700' },
  margeLigneSub:     { fontSize: 10, color: COLORS.gray },

  editLigneCard:     { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1, borderLeftWidth: 3, borderLeftColor: COLORS.info },
  editLigneNom:      { fontSize: 14, fontWeight: '600', color: COLORS.secondary, flex: 1 },
  editSmallInput:    { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 6, padding: 8, fontSize: 14, color: COLORS.secondary },
  editTotal:         { fontSize: 13, fontWeight: '700', color: COLORS.info, paddingTop: 20 },
  editTotauxCard:    { backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 12, marginTop: 8, elevation: 1 },
  editTotauxRow:     { flexDirection: 'row', justifyContent: 'space-between' },
  editSaveBtn:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary, borderRadius: 12, padding: 16, marginTop: 8 },
  editSaveBtnText:   { color: '#fff', fontSize: 15, fontWeight: '700' },
});