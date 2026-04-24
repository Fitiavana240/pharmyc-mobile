// app/(app)/ventes/ajouter.tsx — Pharmy-C v4.3
// ============================================================
// AMÉLIORATIONS :
//   - Multi-unités par produit : ex. 1 boîte + 2 plaquettes + 5 pièces
//     du même paracétamol → une ligne par combinaison dans le panier
//   - Devise réelle via useDevise()
//   - Confirmation si client anonyme avant de soumettre
//   - UX améliorée : stepper +/- sur chaque unité directement
//   - NOUVEAU : choix du type de prix (détail / gros) par produit
// ============================================================
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Modal,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { produitService } from '../../../src/services/produitService';
import { venteService }   from '../../../src/services/venteService';
import { clientService }  from '../../../src/services/clientService';
import { Produit, Client } from '../../../src/types';
import { SearchBar }  from '../../../src/components/shared/SearchBar';
import { EmptyState } from '../../../src/components/shared/EmptyState';
import { COLORS }     from '../../../src/constants/colors';
import { useDevise }  from '../../../src/context/DeviseContext';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';

// ─── Types ───────────────────────────────────────────────────
type Unite = 'boite' | 'plaquette' | 'piece';

/**
 * Une ligne dans le panier = un produit + une unité + un type de prix.
 * Le même produit peut avoir 3 lignes (boite, plaquette, piece).
 */
interface CartLine {
  produit:       Produit;
  unite:         Unite;
  quantite:      number;
  prix_unitaire: number;
  type_prix:     'retail' | 'wholesale';
}

const UNITE_LABELS: Record<Unite, string> = {
  boite:     'Boîte',
  plaquette: 'Plaquette',
  piece:     'Pièce',
};

// ─── Helpers prix & stock ────────────────────────────────────
function getPrixUnite(p: Produit, u: Unite, type: 'retail' | 'wholesale'): number {
  const base = type === 'wholesale' && p.prix_gros ? Number(p.prix_gros) : Number(p.prix_vente);
  const qpb = p.quantite_par_boite || 1;
  const ppp = p.pieces_par_plaquette || 1;
  if (u === 'boite')     return base;
  if (u === 'plaquette') return base / qpb;
  return base / qpb / ppp;
}

function getStockMax(p: Produit, u: Unite): number {
  const ppp = p.pieces_par_plaquette || 1;
  if (u === 'boite')     return p.stock_boite || 0;
  if (u === 'plaquette') return Math.floor((p.stock_total_piece || 0) / ppp);
  return p.stock_total_piece || 0;
}

function cartKey(produitId: number, unite: Unite): string {
  return `${produitId}-${unite}`;
}

// ─────────────────────────────────────────────────────────────
export default function AjouterVenteScreen() {
  const router = useRouter();
  //const { goBack } = useBackNavigation('/(app)/ventes');
  const { format }  = useDevise();

  const [produits,  setProduits]  = useState<Produit[]>([]);
  const [clients,   setClients]   = useState<Client[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [saving,    setSaving]    = useState(false);

  // Panier : Map de cartKey → CartLine
  const [cart, setCart] = useState<Map<string, CartLine>>(new Map());

  const [search,   setSearch]   = useState('');
  const [filtered, setFiltered] = useState<Produit[]>([]);

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  // ── Modal unité ──────────────────────────────────────────
  const [showUniteModal,   setShowUniteModal]   = useState(false);
  const [produitEnCours,   setProduitEnCours]   = useState<Produit | null>(null);
  // quantités saisies dans le modal, une par unité
  const [qteBoite,     setQteBoite]     = useState('0');
  const [qtePlaquette, setQtePlaquette] = useState('0');
  const [qtePiece,     setQtePiece]     = useState('0');
  // type de prix pour ce produit (détail ou gros)
  const [prixType,     setPrixType]     = useState<'retail' | 'wholesale'>('retail');

  // ── Modal client ─────────────────────────────────────────
  const [showClientModal,  setShowClientModal]  = useState(false);
  const [clientSearch,     setClientSearch]     = useState('');
  const [clientsFiltered,  setClientsFiltered]  = useState<Client[]>([]);
  const [clientTab,        setClientTab]        = useState<'search' | 'create'>('search');
  const [newClientNom,     setNewClientNom]     = useState('');
  const [newClientTel,     setNewClientTel]     = useState('');
  const [newClientEmail,   setNewClientEmail]   = useState('');
  const [creatingClient,   setCreatingClient]   = useState(false);

  // ─── Chargement initial ──────────────────────────────────
  useEffect(() => {
    Promise.all([produitService.getProduits(), clientService.getClients()])
      .then(([pRes, cRes]) => {
        setProduits(pRes.data);
        setFiltered(pRes.data);
        setClients(cRes.data);
        setClientsFiltered(cRes.data);
      })
      .catch(() => Alert.alert('Erreur', 'Impossible de charger les données'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(q
      ? produits.filter(p =>
          p.nom.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          (p.categorie || '').toLowerCase().includes(q))
      : produits,
    );
  }, [search, produits]);

  useEffect(() => {
    const q = clientSearch.toLowerCase();
    setClientsFiltered(q
      ? clients.filter(c =>
          c.nom.toLowerCase().includes(q) ||
          (c.telephone || '').includes(q))
      : clients,
    );
  }, [clientSearch, clients]);

  // ─── Ouvrir le modal multi-unités pour un produit ────────
  const handleOpenUniteModal = (produit: Produit) => {
    if ((produit.stock_total_piece || 0) <= 0) return;
    setProduitEnCours(produit);
    // Pré-remplir les quantités déjà dans le panier
    setQteBoite(     String(cart.get(cartKey(produit.id, 'boite'))?.quantite     || 0));
    setQtePlaquette( String(cart.get(cartKey(produit.id, 'plaquette'))?.quantite || 0));
    setQtePiece(     String(cart.get(cartKey(produit.id, 'piece'))?.quantite     || 0));
    // Réinitialiser le type de prix (par défaut détail)
    setPrixType('retail');
    setShowUniteModal(true);
  };

  // ─── Confirmer les quantités multi-unités ────────────────
  const handleConfirmerAjout = () => {
    if (!produitEnCours) return;

    const nb = {
      boite:     parseInt(qteBoite || '0') || 0,
      plaquette: parseInt(qtePlaquette || '0') || 0,
      piece:     parseInt(qtePiece || '0') || 0
    };

    // Vérification : au moins une unité > 0
    if (nb.boite + nb.plaquette + nb.piece === 0) {
      Alert.alert('Erreur', 'Saisissez au moins une quantité supérieure à 0');
      return;
    }

    // Vérification stock pour chaque unité
    const units: Unite[] = ['boite', 'plaquette', 'piece'];
    for (const u of units) {
      if (nb[u] > 0) {
        const max = getStockMax(produitEnCours, u);
        if (nb[u] > max) {
          Alert.alert('Stock insuffisant', `Stock disponible : ${max} ${UNITE_LABELS[u].toLowerCase()}(s)`);
          return;
        }
      }
    }

    // Vérifier si le produit a un prix de gros quand le type est "wholesale"
    if (prixType === 'wholesale' && !produitEnCours.prix_gros) {
      Alert.alert('Prix de gros non défini', `Le produit "${produitEnCours.nom}" n'a pas de prix de gros défini.`);
      return;
    }

    // Mise à jour du panier
    const newCart = new Map(cart);
    for (const u of units) {
      const key = cartKey(produitEnCours.id, u);
      if (nb[u] > 0) {
        newCart.set(key, {
          produit:       produitEnCours,
          unite:         u,
          quantite:      nb[u],
          prix_unitaire: getPrixUnite(produitEnCours, u, prixType),
          type_prix:     prixType,
        });
      } else {
        newCart.delete(key);
      }
    }
    setCart(newCart);
    setShowUniteModal(false);
  };

  // ─── Supprimer une ligne du panier ───────────────────────
  const removeCartLine = (key: string) => {
    const newCart = new Map(cart);
    newCart.delete(key);
    setCart(newCart);
  };

  // ─── Stepper +/- direct sur une ligne panier ─────────────
  const updateCartLineQty = (key: string, delta: number) => {
    const line = cart.get(key);
    if (!line) return;
    const newQty = line.quantite + delta;
    if (newQty <= 0) {
      removeCartLine(key);
    } else {
      const max = getStockMax(line.produit, line.unite);
      if (newQty > max) return;
      const newCart = new Map(cart);
      newCart.set(key, { ...line, quantite: newQty });
      setCart(newCart);
    }
  };

  // ─── Créer client rapide ─────────────────────────────────
  const handleCreerClient = async () => {
    if (!newClientNom.trim()) { Alert.alert('Erreur', 'Le nom du client est requis'); return; }
    setCreatingClient(true);
    try {
      const res = await clientService.createClient({
        nom:       newClientNom.trim(),
        telephone: newClientTel.trim()  || undefined,
        email:     newClientEmail.trim() || undefined,
      });
      const nouveau: Client = res.data;
      setClients(prev => [...prev, nouveau]);
      setSelectedClient(nouveau);
      setShowClientModal(false);
      setNewClientNom(''); setNewClientTel(''); setNewClientEmail('');
      setClientTab('search');
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur création client');
    } finally {
      setCreatingClient(false);
    }
  };

  // ─── Soumission ──────────────────────────────────────────
  const cartLines = Array.from(cart.values());
  const total     = cartLines.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0);

  const handleSubmit = async () => {
    if (cartLines.length === 0) { Alert.alert('Panier vide', 'Ajoutez au moins un produit'); return; }

    // Confirmation si client anonyme
    if (!selectedClient) {
      Alert.alert(
        'Vente sans client',
        'Vous allez enregistrer cette vente sans associer de client. Continuer ?',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Continuer', onPress: () => _soumettre() },
        ],
      );
      return;
    }
    _soumettre();
  };

  const _soumettre = async () => {
    setSaving(true);
    try {
      // Regrouper par produit : un item par produit avec les 3 unités et le type de prix
      const byProduit = new Map<number, {
        boite: number; plaquette: number; piece: number;
        type_prix: 'retail' | 'wholesale';
      }>();
      for (const line of cartLines) {
        const existing = byProduit.get(line.produit.id) || {
          boite: 0, plaquette: 0, piece: 0,
          type_prix: line.type_prix
        };
        existing[line.unite] += line.quantite;
        // Si plusieurs lignes du même produit avec des types différents, on prend le type de la première (normalement identique)
        if (existing.type_prix !== line.type_prix) {
          console.warn(`Produit ${line.produit.id} a deux types de prix différents – utilisation du premier`);
        }
        byProduit.set(line.produit.id, existing);
      }

      const items = Array.from(byProduit.entries()).map(([id_produit, qtys]) => ({
        id_produit,
        quantite_boite:     qtys.boite,
        quantite_plaquette: qtys.plaquette,
        quantite_piece:     qtys.piece,
        type_prix:          qtys.type_prix,
      }));

      const res = await venteService.creerCommande({
        id_client:  selectedClient?.id,
        client_nom: selectedClient?.nom,
        items,
      });

      const venteId = res.data.vente?.id;
      if (venteId) await venteService.validerCommande(venteId);

      Alert.alert(
        '✅ Vente confirmée !',
        `Total : ${format(total)}${selectedClient ? `\nClient : ${selectedClient.nom}` : '\nClient anonyme'}`,
        [{ text: 'OK', onPress: () => router.replace('/(app)/ventes') }],
      );
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la vente');
    } finally {
      setSaving(false);
    }
  };

  // ─── Vérifier si un produit a des lignes dans le panier ──
  const produitDansCartCount = (produit: Produit): number => {
    let count = 0;
    for (const u of ['boite', 'plaquette', 'piece'] as Unite[]) {
      const line = cart.get(cartKey(produit.id, u));
      if (line) count += line.quantite;
    }
    return count;
  };

  // ─────────────────────────────────────────────────────────
  if (loading) return (
    <View style={s.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.container}>

        {/* ── Header ── */}
        <View style={s.header}>
          <TouchableOpacity onPress={router.back}>
            <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
          </TouchableOpacity>
          <Text style={s.title}>Nouvelle vente</Text>
          <TouchableOpacity style={s.clientHeaderBtn} onPress={() => setShowClientModal(true)}>
            <Ionicons name="person-add-outline" size={22} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        {/* ── Barre client ── */}
        <TouchableOpacity style={s.clientBar} onPress={() => setShowClientModal(true)}>
          <Ionicons
            name={selectedClient ? 'person-circle' : 'person-outline'}
            size={18}
            color={selectedClient ? COLORS.primary : COLORS.gray}
          />
          <Text style={[s.clientText, selectedClient && { color: COLORS.primary, fontWeight: '600' }]}>
            {selectedClient
              ? `${selectedClient.nom}${selectedClient.telephone ? '  ·  ' + selectedClient.telephone : ''}`
              : '⚠️  Client anonyme — toucher pour associer un client'}
          </Text>
          {selectedClient
            ? <TouchableOpacity onPress={() => setSelectedClient(null)}>
                <Ionicons name="close-circle" size={18} color={COLORS.gray} />
              </TouchableOpacity>
            : <Ionicons name="chevron-forward" size={16} color={COLORS.gray} />
          }
        </TouchableOpacity>

        {/* ── Recherche produit ── */}
        <SearchBar value={search} onChangeText={setSearch} placeholder="Rechercher un produit..." />

        {/* ── Liste produits ── */}
        <FlatList
          data={filtered}
          keyExtractor={item => item.id.toString()}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<EmptyState icon="cube-outline" title="Aucun produit" subtitle="Modifiez la recherche" />}
          renderItem={({ item }) => {
            const inCartQty = produitDansCartCount(item);
            const stockOk   = (item.stock_total_piece || 0) > 0;

            return (
              <TouchableOpacity
                style={[s.prodCard, !stockOk && s.prodCardDisabled]}
                onPress={() => stockOk && handleOpenUniteModal(item)}
                disabled={!stockOk}
                activeOpacity={0.75}
              >
                <View style={s.prodInfo}>
                  <Text style={s.prodNom} numberOfLines={1}>{item.nom}</Text>
                  <View style={s.prixRow}>
                    <Text style={s.prixBoite}>{format(item.prix_vente)}/bt</Text>
                    {item.prix_plaquette != null && (
                      <Text style={s.prixUnit}>{format(item.prix_plaquette)}/pl</Text>
                    )}
                    {item.prix_piece != null && (
                      <Text style={s.prixUnit}>{format(item.prix_piece)}/pc</Text>
                    )}
                  </View>
                  <Text style={[s.prodStock, !stockOk && { color: COLORS.danger }]}>
                    {stockOk
                      ? `${item.stock_boite} boîtes · ${item.stock_total_piece} pcs`
                      : 'Rupture de stock'}
                  </Text>
                </View>

                {inCartQty > 0 ? (
                  <View style={s.inCartBadge}>
                    <Ionicons name="create-outline" size={14} color={COLORS.primary} />
                    <Text style={s.inCartText}>Modifier</Text>
                  </View>
                ) : (
                  <View style={s.addCircle}>
                    <Ionicons name="add" size={22} color={stockOk ? COLORS.primary : COLORS.gray} />
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
        />

        {/* ── Panier fixe en bas ── */}
        {cartLines.length > 0 && (
          <View style={s.cartPanel}>
            <ScrollView style={s.cartLines} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {cartLines.map(line => {
                const key = cartKey(line.produit.id, line.unite);
                return (
                  <View key={key} style={s.cartRow}>
                    <TouchableOpacity onPress={() => removeCartLine(key)} style={s.trashBtn}>
                      <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                    </TouchableOpacity>

                    <Text style={s.cartNom} numberOfLines={1}>
                      {line.produit.nom}
                      {line.type_prix === 'wholesale' && (
                        <Text style={s.wholesaleBadge}> (gros)</Text>
                      )}
                    </Text>
                    <Text style={s.cartUnite}>{UNITE_LABELS[line.unite]}</Text>

                    {/* Stepper +/- inline */}
                    <View style={s.cartStepper}>
                      <TouchableOpacity style={s.stepBtn} onPress={() => updateCartLineQty(key, -1)}>
                        <Ionicons name="remove" size={12} color={COLORS.primary} />
                      </TouchableOpacity>
                      <Text style={s.cartQte}>{line.quantite}</Text>
                      <TouchableOpacity style={s.stepBtn} onPress={() => updateCartLineQty(key, +1)}>
                        <Ionicons name="add" size={12} color={COLORS.primary} />
                      </TouchableOpacity>
                    </View>

                    <Text style={s.cartMontant}>{format(line.quantite * line.prix_unitaire)}</Text>
                  </View>
                );
              })}
            </ScrollView>

            <View style={s.cartFooter}>
              <View style={s.totalWrap}>
                <Text style={s.totalLabel}>{cartLines.length} ligne{cartLines.length > 1 ? 's' : ''}</Text>
                <Text style={s.totalAmount}>{format(total)}</Text>
              </View>
              <TouchableOpacity
                style={[s.confirmBtn, saving && s.confirmBtnDisabled]}
                onPress={handleSubmit}
                disabled={saving}
                activeOpacity={0.85}
              >
                {saving
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <>
                      <Ionicons name="checkmark-circle" size={20} color="#fff" />
                      <Text style={s.confirmBtnText}>Confirmer</Text>
                    </>
                }
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* ══════════════════════════════════════════════════════
          MODAL MULTI-UNITÉS + SÉLECTION DU TYPE DE PRIX
      ══════════════════════════════════════════════════════ */}
      <Modal visible={showUniteModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <View style={s.modalHeader}>
              <View style={s.modalIconBox}>
                <Ionicons name="cube" size={20} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle} numberOfLines={1}>{produitEnCours?.nom}</Text>
                <Text style={s.modalSub}>
                  Stock : {produitEnCours?.stock_boite} boîtes · {produitEnCours?.stock_total_piece} pcs
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowUniteModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {/* ── Sélecteur du type de prix ── */}
            <View style={s.prixTypeSelector}>
              <TouchableOpacity
                style={[s.prixTypeOption, prixType === 'retail' && s.prixTypeActive]}
                onPress={() => setPrixType('retail')}
              >
                <Text style={[s.prixTypeText, prixType === 'retail' && s.prixTypeTextActive]}>Prix détail</Text>
                {produitEnCours && (
                  <Text style={s.prixTypeSub}>{format(getPrixUnite(produitEnCours, 'boite', 'retail'))}/boîte</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  s.prixTypeOption,
                  prixType === 'wholesale' && s.prixTypeActive,
                  !produitEnCours?.prix_gros && s.prixTypeDisabled
                ]}
                onPress={() => produitEnCours?.prix_gros && setPrixType('wholesale')}
                disabled={!produitEnCours?.prix_gros}
              >
                <Text style={[s.prixTypeText, prixType === 'wholesale' && s.prixTypeTextActive]}>Prix gros</Text>
                {produitEnCours && produitEnCours.prix_gros ? (
                  <Text style={s.prixTypeSub}>{format(getPrixUnite(produitEnCours, 'boite', 'wholesale'))}/boîte</Text>
                ) : (
                  <Text style={s.prixTypeSub}>Non défini</Text>
                )}
              </TouchableOpacity>
            </View>

            <Text style={s.modalHint}>
              Vous pouvez combiner plusieurs unités du même produit 👇
            </Text>

            {/* ── Ligne boîte ── */}
            <UniteRow
              label="Boîte"
              icon="cube"
              prix={produitEnCours ? format(getPrixUnite(produitEnCours, 'boite', prixType)) : ''}
              stockMax={produitEnCours ? getStockMax(produitEnCours, 'boite') : 0}
              value={qteBoite}
              onChange={setQteBoite}
            />
            {/* ── Ligne plaquette ── */}
            <UniteRow
              label="Plaquette"
              icon="layers"
              prix={produitEnCours ? format(getPrixUnite(produitEnCours, 'plaquette', prixType)) : ''}
              stockMax={produitEnCours ? getStockMax(produitEnCours, 'plaquette') : 0}
              value={qtePlaquette}
              onChange={setQtePlaquette}
            />
            {/* ── Ligne pièce ── */}
            <UniteRow
              label="Pièce"
              icon="ellipse"
              prix={produitEnCours ? format(getPrixUnite(produitEnCours, 'piece', prixType)) : ''}
              stockMax={produitEnCours ? getStockMax(produitEnCours, 'piece') : 0}
              value={qtePiece}
              onChange={setQtePiece}
            />

            {/* Total de la sélection */}
            {produitEnCours && (
              <View style={s.selectionTotal}>
                <Text style={s.selectionTotalLabel}>Total sélection :</Text>
                <Text style={s.selectionTotalVal}>
                  {format(
                    (parseInt(qteBoite     || '0') || 0) * getPrixUnite(produitEnCours, 'boite', prixType) +
                    (parseInt(qtePlaquette || '0') || 0) * getPrixUnite(produitEnCours, 'plaquette', prixType) +
                    (parseInt(qtePiece     || '0') || 0) * getPrixUnite(produitEnCours, 'piece', prixType),
                  )}
                </Text>
              </View>
            )}

            <TouchableOpacity style={s.addToCartBtn} onPress={handleConfirmerAjout}>
              <Ionicons name="cart" size={18} color="#fff" />
              <Text style={s.addToCartText}>Ajouter au panier</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ══════════════════════════════════════════════════════
          MODAL CLIENT (inchangé)
      ══════════════════════════════════════════════════════ */}
      <Modal visible={showClientModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.modalBox, { maxHeight: '85%' }]}>
            <View style={s.modalHeader}>
              <View style={s.modalIconBox}>
                <Ionicons name="people" size={20} color={COLORS.primary} />
              </View>
              <Text style={s.modalTitle}>Client</Text>
              <TouchableOpacity onPress={() => setShowClientModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            <View style={s.tabBar}>
              {(['search', 'create'] as const).map(tab => (
                <TouchableOpacity
                  key={tab}
                  style={[s.tab, clientTab === tab && s.tabActive]}
                  onPress={() => setClientTab(tab)}
                >
                  <Ionicons
                    name={tab === 'search' ? 'search' : 'person-add'}
                    size={15}
                    color={clientTab === tab ? COLORS.primary : COLORS.gray}
                  />
                  <Text style={[s.tabText, clientTab === tab && s.tabTextActive]}>
                    {tab === 'search' ? 'Client existant' : 'Nouveau client'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {clientTab === 'search' && (
              <>
                <TextInput
                  style={s.clientSearchInput}
                  placeholder="Rechercher par nom ou téléphone..."
                  value={clientSearch}
                  onChangeText={setClientSearch}
                  autoFocus
                />
                <ScrollView style={{ maxHeight: 280 }} keyboardShouldPersistTaps="handled">
                  {/* Option anonyme */}
                  <TouchableOpacity
                    style={s.clientItem}
                    onPress={() => { setSelectedClient(null); setShowClientModal(false); }}
                  >
                    <View style={[s.clientAvatar, { backgroundColor: COLORS.grayLight }]}>
                      <Ionicons name="person-outline" size={18} color={COLORS.gray} />
                    </View>
                    <View>
                      <Text style={s.clientNom}>Client anonyme</Text>
                      <Text style={s.clientSub}>Vente sans client associé</Text>
                    </View>
                  </TouchableOpacity>

                  {clientsFiltered.map(c => (
                    <TouchableOpacity
                      key={c.id}
                      style={[s.clientItem, selectedClient?.id === c.id && s.clientItemSelected]}
                      onPress={() => { setSelectedClient(c); setShowClientModal(false); setClientSearch(''); }}
                    >
                      <View style={s.clientAvatar}>
                        <Text style={s.clientAvatarText}>{c.nom.charAt(0).toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.clientNom}>{c.nom}</Text>
                        {c.telephone && <Text style={s.clientSub}>{c.telephone}</Text>}
                      </View>
                      {selectedClient?.id === c.id && (
                        <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                      )}
                    </TouchableOpacity>
                  ))}

                  {clientsFiltered.length === 0 && clientSearch.length > 0 && (
                    <View style={s.noClientWrap}>
                      <Text style={s.noClientText}>Aucun client pour "{clientSearch}"</Text>
                      <TouchableOpacity
                        onPress={() => { setNewClientNom(clientSearch); setClientTab('create'); }}
                        style={s.createFromSearchBtn}
                      >
                        <Ionicons name="person-add" size={16} color={COLORS.primary} />
                        <Text style={s.createFromSearchText}>Créer "{clientSearch}"</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </ScrollView>
              </>
            )}

            {clientTab === 'create' && (
              <ScrollView keyboardShouldPersistTaps="handled" style={{ marginTop: 8 }}>
                {[
                  { label: 'Nom complet *', value: newClientNom, set: setNewClientNom, type: 'default' as const, caps: 'words' as const },
                  { label: 'Téléphone', value: newClientTel, set: setNewClientTel, type: 'phone-pad' as const, caps: 'none' as const },
                  { label: 'Email', value: newClientEmail, set: setNewClientEmail, type: 'email-address' as const, caps: 'none' as const },
                ].map(f => (
                  <View key={f.label}>
                    <Text style={s.createLabel}>{f.label}</Text>
                    <TextInput
                      style={s.createInput}
                      value={f.value}
                      onChangeText={f.set}
                      keyboardType={f.type}
                      autoCapitalize={f.caps}
                    />
                  </View>
                ))}
                <TouchableOpacity
                  style={[s.createBtn, creatingClient && { opacity: 0.7 }]}
                  onPress={handleCreerClient}
                  disabled={creatingClient}
                >
                  {creatingClient
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <><Ionicons name="person-add" size={18} color="#fff" /><Text style={s.createBtnText}>Créer et sélectionner</Text></>
                  }
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

// ─── Composant ligne d'unité ─────────────────────────────────
function UniteRow({
  label, icon, prix, stockMax, value, onChange,
}: {
  label: string; icon: string; prix: string;
  stockMax: number; value: string; onChange: (v: string) => void;
}) {
  const qty = parseInt(value || '0') || 0;
  return (
    <View style={s.uniteRow}>
      <View style={s.uniteLeft}>
        <Ionicons name={icon as any} size={18} color={COLORS.primary} />
        <View>
          <Text style={s.uniteLabel}>{label}</Text>
          <Text style={s.unitePrix}>{prix} · stock : {stockMax}</Text>
        </View>
      </View>
      <View style={s.uniteStepper}>
        <TouchableOpacity
          style={s.stepperBtn}
          onPress={() => onChange(String(Math.max(0, qty - 1)))}
        >
          <Ionicons name="remove" size={16} color={COLORS.primary} />
        </TouchableOpacity>
        <TextInput
          style={s.stepperInput}
          value={value}
          onChangeText={v => onChange(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          selectTextOnFocus
          maxLength={3}
        />
        <TouchableOpacity
          style={s.stepperBtn}
          onPress={() => { if (qty < stockMax) onChange(String(qty + 1)); }}
        >
          <Ionicons name="add" size={16} color={COLORS.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container:         { flex: 1, backgroundColor: COLORS.background },
  centered:          { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:            { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:             { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  clientHeaderBtn:   { padding: 4 },
  clientBar:         { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.primaryLight, paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#c8f0e0' },
  clientText:        { flex: 1, fontSize: 13, color: COLORS.gray },
  prodCard:          { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 12, marginBottom: 6, borderRadius: 10, padding: 12, elevation: 1 },
  prodCardDisabled:  { opacity: 0.4 },
  prodInfo:          { flex: 1, marginRight: 8 },
  prodNom:           { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  prixRow:           { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 3 },
  prixBoite:         { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  prixUnit:          { fontSize: 11, color: COLORS.gray },
  prodStock:         { fontSize: 11, color: COLORS.gray, marginTop: 3 },
  inCartBadge:       { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  inCartText:        { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  addCircle:         { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center' },

  // Panier
  cartPanel:         { backgroundColor: '#fff', borderTopWidth: 1.5, borderTopColor: COLORS.border, elevation: 12, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: -3 } },
  cartLines:         { maxHeight: 150 },
  cartRow:           { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight, gap: 4 },
  trashBtn:          { padding: 4 },
  cartNom:           { flex: 1, fontSize: 12, color: COLORS.secondary },
  wholesaleBadge:    { fontSize: 10, color: COLORS.info, fontWeight: 'normal' },
  cartUnite:         { fontSize: 11, color: COLORS.gray, minWidth: 52 },
  cartStepper:       { flexDirection: 'row', alignItems: 'center', gap: 2 },
  stepBtn:           { width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  cartQte:           { fontSize: 14, fontWeight: '700', color: COLORS.primary, minWidth: 24, textAlign: 'center' },
  cartMontant:       { fontSize: 12, fontWeight: '700', color: COLORS.primary, minWidth: 70, textAlign: 'right' },
  cartFooter:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, paddingBottom: Platform.OS === 'ios' ? 24 : 12 },
  totalWrap:         { flex: 1 },
  totalLabel:        { fontSize: 11, color: COLORS.gray },
  totalAmount:       { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  confirmBtn:        { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primary, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 12, elevation: 4 },
  confirmBtnDisabled:{ opacity: 0.65 },
  confirmBtnText:    { color: '#fff', fontSize: 14, fontWeight: '700' },

  // Modal commun
  modalOverlay:      { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox:          { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36 },
  modalHeader:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  modalIconBox:      { width: 38, height: 38, borderRadius: 10, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  modalTitle:        { flex: 1, fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  modalSub:          { fontSize: 11, color: COLORS.gray, marginTop: 1 },
  modalHint:         { fontSize: 12, color: COLORS.gray, marginBottom: 14, paddingHorizontal: 2 },

  // Sélecteur type de prix
  prixTypeSelector:  { flexDirection: 'row', gap: 12, marginBottom: 16 },
  prixTypeOption:    { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, alignItems: 'center' },
  prixTypeActive:    { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  prixTypeDisabled:  { opacity: 0.5, backgroundColor: COLORS.grayLight },
  prixTypeText:      { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  prixTypeTextActive:{ color: COLORS.primary },
  prixTypeSub:       { fontSize: 11, color: COLORS.gray, marginTop: 4 },

  // Lignes d'unité dans le modal
  uniteRow:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  uniteLeft:         { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  uniteLabel:        { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  unitePrix:         { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  uniteStepper:      { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepperBtn:        { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  stepperInput:      { width: 52, height: 40, borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: 8, textAlign: 'center', fontSize: 18, fontWeight: '700', color: COLORS.secondary },

  selectionTotal:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 10, padding: 12, marginTop: 14, marginBottom: 14 },
  selectionTotalLabel:{ fontSize: 13, color: COLORS.secondary, fontWeight: '500' },
  selectionTotalVal: { fontSize: 18, fontWeight: 'bold', color: COLORS.primary },

  addToCartBtn:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary, borderRadius: 12, padding: 15 },
  addToCartText:     { color: '#fff', fontSize: 15, fontWeight: '700' },

  // Modal client (inchangé)
  tabBar:            { flexDirection: 'row', borderRadius: 10, backgroundColor: COLORS.grayLight, padding: 3, marginBottom: 14 },
  tab:               { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8, borderRadius: 8 },
  tabActive:         { backgroundColor: '#fff', elevation: 2 },
  tabText:           { fontSize: 13, color: COLORS.gray },
  tabTextActive:     { color: COLORS.primary, fontWeight: '700' },
  clientSearchInput: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 11, fontSize: 14, marginBottom: 8, color: COLORS.secondary },
  clientItem:        { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  clientItemSelected:{ backgroundColor: COLORS.primaryLight, borderRadius: 8, paddingHorizontal: 8 },
  clientAvatar:      { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  clientAvatarText:  { fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  clientNom:         { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  clientSub:         { fontSize: 12, color: COLORS.gray, marginTop: 1 },
  noClientWrap:      { padding: 16, alignItems: 'center', gap: 10 },
  noClientText:      { fontSize: 13, color: COLORS.gray, textAlign: 'center' },
  createFromSearchBtn:{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primaryLight, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  createFromSearchText:{ fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  createLabel:       { fontSize: 12, fontWeight: '600', color: COLORS.gray, marginBottom: 6, marginTop: 10 },
  createInput:       { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, fontSize: 15, marginBottom: 4, color: COLORS.secondary },
  createBtn:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary, borderRadius: 12, padding: 14, marginTop: 16, marginBottom: 10 },
  createBtnText:     { color: '#fff', fontSize: 15, fontWeight: '700' },
});