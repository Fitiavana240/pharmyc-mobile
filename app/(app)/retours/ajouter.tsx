
// app/(app)/retours/ajouter.tsx
// ─────────────────────────────────────────────
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert,
  TouchableOpacity, ActivityIndicator, ScrollView,
} from 'react-native';
import { router, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { retourService } from '../../../src/services/retourService';
import { venteService } from '../../../src/services/venteService';
import { produitService } from '../../../src/services/produitService';
import { Vente, Produit } from '../../../src/types';
import { formatCurrency } from '../../../src/utils/formatters';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';
 
interface LigneRetourForm {
  id: number;
  id_produit: number;
  produit_nom: string;
  quantite: string;
  prix_unitaire: string;
  etat_produit: string;
}
 
export default function AjouterRetourScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const [produits, setProduits] = useState<Produit[]>([]);
  const [selectedVente, setSelectedVente] = useState<Vente | null>(null);
  const [venteSearch, setVenteSearch] = useState('');
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [showVenteSearch, setShowVenteSearch] = useState(false);
  const [motif, setMotif] = useState('');
  const [typeRetour, setTypeRetour] = useState('client_insatisfait');
  const [notes, setNotes] = useState('');
  const [lignes, setLignes] = useState<LigneRetourForm[]>([]);
  const [saving, setSaving] = useState(false);
  const [nextId, setNextId] = useState(1);
 
  const TYPES = ['client_insatisfait', 'produit_defectueux', 'erreur_dispensation', 'perime', 'autre'];
  const ETATS = ['bon', 'defectueux', 'perime'];
 
  useEffect(() => {
    Promise.all([
      produitService.getProduits(),
      venteService.getVentes({ statut: 'payee' }),
    ]).then(([pRes, vRes]) => {
      setProduits(pRes.data);
      setVentes(vRes.data);
    });
  }, []);
 
  const addLigne = (produit: Produit) => {
    if (lignes.find(l => l.id_produit === produit.id)) return;
    setLignes(ls => [...ls, {
      id: nextId, id_produit: produit.id,
      produit_nom: produit.nom,
      quantite: '1',
      prix_unitaire: String(produit.prix_vente),
      etat_produit: 'bon',
    }]);
    setNextId(n => n + 1);
  };
 
  const updateLigne = (id: number, key: keyof LigneRetourForm, val: string) => {
    setLignes(ls => ls.map(l => l.id === id ? { ...l, [key]: val } : l));
  };
 
  const removeLigne = (id: number) => setLignes(ls => ls.filter(l => l.id !== id));
 
  const totalEstime = lignes.reduce((sum, l) => {
    return sum + (parseFloat(l.quantite) || 0) * (parseFloat(l.prix_unitaire) || 0);
  }, 0);
 
  const filteredProduits = venteSearch
    ? produits.filter(p => p.nom.toLowerCase().includes(venteSearch.toLowerCase())).slice(0, 6)
    : [];
 
  const filteredVentes = venteSearch
    ? ventes.filter(v => v.code.toLowerCase().includes(venteSearch.toLowerCase()) || (v.client_nom || '').toLowerCase().includes(venteSearch.toLowerCase())).slice(0, 5)
    : [];
 
  const handleSave = async () => {
    if (!motif.trim()) { Alert.alert('Erreur', 'Le motif est requis'); return; }
    if (lignes.length === 0) { Alert.alert('Erreur', 'Ajoutez au moins un produit'); return; }
 
    setSaving(true);
    try {
      await retourService.createRetour({
        id_vente: selectedVente?.id,
        motif,
        type_retour: typeRetour,
        notes: notes || undefined,
        lignes: lignes.map(l => ({
          id_produit: l.id_produit,
          quantite: parseInt(l.quantite) || 1,
          prix_unitaire: parseFloat(l.prix_unitaire) || 0,
          etat_produit: l.etat_produit,
        })),
      });
      Alert.alert('Succès', 'Retour enregistré !', [
        { text: 'OK', onPress: () => history.goBack() },
      ]);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur création');
    } finally { setSaving(false); }
  };
 
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <View style={ar.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={ar.title}>Nouveau retour</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color={COLORS.primary} size="small" /> : (
            <Text style={ar.saveText}>Enregistrer</Text>
          )}
        </TouchableOpacity>
      </View>
 
      <ScrollView contentContainerStyle={ar.body} keyboardShouldPersistTaps="handled">
 
        {/* Vente associée */}
        <Text style={ar.section}>Vente associée (optionnel)</Text>
        {selectedVente ? (
          <View style={ar.selectedItem}>
            <View>
              <Text style={ar.selectedCode}>{selectedVente.code}</Text>
              <Text style={ar.selectedSub}>{selectedVente.client_nom} — {formatCurrency(selectedVente.total)}</Text>
            </View>
            <TouchableOpacity onPress={() => { setSelectedVente(null); setLignes([]); }}>
              <Ionicons name="close-circle" size={20} color={COLORS.gray} />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <TextInput style={ar.input} placeholder="Rechercher une vente (code ou client)..."
              value={venteSearch} onChangeText={setVenteSearch} />
            {filteredVentes.length > 0 && (
              <View style={ar.dropList}>
                {filteredVentes.map(v => (
                  <TouchableOpacity key={v.id} style={ar.dropItem}
                    onPress={() => { setSelectedVente(v); setVenteSearch(''); }}>
                    <Text style={ar.dropText}>{v.code} — {v.client_nom}</Text>
                    <Text style={ar.dropSub}>{formatCurrency(v.total)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}
 
        {/* Motif et type */}
        <Text style={ar.section}>Motif *</Text>
        <TextInput style={ar.input} placeholder="Décrivez le motif du retour..."
          value={motif} onChangeText={setMotif} />
 
        <Text style={ar.section}>Type de retour</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ar.typesList}>
          {TYPES.map(t => (
            <TouchableOpacity key={t}
              style={[ar.typeChip, typeRetour === t && ar.typeChipActive]}
              onPress={() => setTypeRetour(t)}>
              <Text style={[ar.typeText, typeRetour === t && { color: '#fff' }]}>
                {t.replace(/_/g, ' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
 
        {/* Produits à retourner */}
        <Text style={ar.section}>Produits retournés</Text>
        <TextInput style={ar.input} placeholder="Rechercher un produit à ajouter..."
          value={venteSearch} onChangeText={setVenteSearch} />
        {filteredProduits.length > 0 && (
          <View style={ar.dropList}>
            {filteredProduits.map(p => (
              <TouchableOpacity key={p.id} style={ar.dropItem}
                onPress={() => { addLigne(p); setVenteSearch(''); }}>
                <Text style={ar.dropText}>{p.nom}</Text>
                <Text style={ar.dropSub}>{formatCurrency(p.prix_vente)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
 
        {lignes.map(ligne => (
          <View key={ligne.id} style={ar.ligneCard}>
            <View style={ar.ligneHeader}>
              <Text style={ar.ligneNom} numberOfLines={1}>{ligne.produit_nom}</Text>
              <TouchableOpacity onPress={() => removeLigne(ligne.id)}>
                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
            <View style={ar.ligneFields}>
              <View style={{ flex: 1 }}>
                <Text style={ar.fieldLabel}>Quantité</Text>
                <TextInput style={ar.smallInput} value={ligne.quantite}
                  onChangeText={v => updateLigne(ligne.id, 'quantite', v)} keyboardType="number-pad" />
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={ar.fieldLabel}>Prix unitaire</Text>
                <TextInput style={ar.smallInput} value={ligne.prix_unitaire}
                  onChangeText={v => updateLigne(ligne.id, 'prix_unitaire', v)} keyboardType="decimal-pad" />
              </View>
            </View>
            <Text style={ar.fieldLabel}>État du produit</Text>
            <View style={ar.etatsList}>
              {ETATS.map(e => (
                <TouchableOpacity key={e}
                  style={[ar.etatChip, ligne.etat_produit === e && ar.etatChipActive]}
                  onPress={() => updateLigne(ligne.id, 'etat_produit', e)}>
                  <Text style={[ar.etatText, ligne.etat_produit === e && { color: '#fff' }]}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
 
        {lignes.length > 0 && (
          <View style={ar.totalRow}>
            <Text style={ar.totalLabel}>Total estimé</Text>
            <Text style={ar.totalVal}>{formatCurrency(totalEstime)}</Text>
          </View>
        )}
 
        <TextInput style={[ar.input, { height: 70 }]} placeholder="Notes..."
          value={notes} onChangeText={setNotes} multiline />
      </ScrollView>
    </View>
  );
}
 
const ar = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  saveText: { fontSize: 15, color: COLORS.primary, fontWeight: '600' },
  body: { padding: 16, paddingBottom: 40 },
  section: { fontSize: 12, fontWeight: '700', color: COLORS.gray, marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.8 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 11, fontSize: 15, backgroundColor: '#fff', marginBottom: 8 },
  selectedItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 8, padding: 12, marginBottom: 8 },
  selectedCode: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  selectedSub: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  dropList: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, maxHeight: 160, overflow: 'hidden', marginBottom: 8 },
  dropItem: { flexDirection: 'row', justifyContent: 'space-between', padding: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  dropText: { fontSize: 14, color: COLORS.secondary },
  dropSub: { fontSize: 12, color: COLORS.gray },
  typesList: { paddingBottom: 8, gap: 8 },
  typeChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  typeChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  typeText: { fontSize: 12, color: COLORS.gray },
  ligneCard: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1, borderLeftWidth: 3, borderLeftColor: COLORS.warning },
  ligneHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  ligneNom: { fontSize: 14, fontWeight: '600', color: COLORS.secondary, flex: 1 },
  ligneFields: { flexDirection: 'row', marginBottom: 8 },
  fieldLabel: { fontSize: 11, color: COLORS.gray, marginBottom: 4 },
  smallInput: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 6, padding: 8, fontSize: 14 },
  etatsList: { flexDirection: 'row', gap: 8 },
  etatChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 15, borderWidth: 1, borderColor: COLORS.border },
  etatChipActive: { backgroundColor: COLORS.warning, borderColor: COLORS.warning },
  etatText: { fontSize: 12, color: COLORS.gray },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: 8, padding: 14, marginBottom: 12 },
  totalLabel: { fontSize: 15, color: COLORS.gray },
  totalVal: { fontSize: 18, fontWeight: 'bold', color: COLORS.danger },
});
 

