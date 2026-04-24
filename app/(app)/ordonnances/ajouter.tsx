// app/(app)/ordonnances/ajouter.tsx
// ─────────────────────────────────────────────
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert,
  TouchableOpacity, ActivityIndicator, ScrollView, FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ordonnanceService } from '../../../src/services/ordonnanceService';
import { clientService } from '../../../src/services/clientService';
import { produitService } from '../../../src/services/produitService';
import { Client, Produit } from '../../../src/types';
import { COLORS } from '../../../src/constants/colors';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';

interface LigneOrdonnanceFormProps {
  ligne: LigneForm;
  index: number;
  produits: Produit[];
  onUpdate: (key: keyof LigneForm, val: string | number | undefined) => void;
  onRemove: () => void;
  onLinkProduit: (produit: Produit) => void;
  canRemove: boolean;
}
 
interface LigneForm {
  id: number;
  id_produit?: number;
  medicament_nom: string;
  dosage: string;
  posologie: string;
  quantite_prescrite: string;
}
 
export default function AjouterOrdonnanceScreen() {
  const router = useRouter();
 // const { router.back } = useBackNavigation('/(app)/ordonnances');
  const [clients, setClients] = useState<Client[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [showClientSearch, setShowClientSearch] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [form, setForm] = useState({
    medecin_nom: '',
    medecin_telephone: '',
    specialite: '',
    patient_nom: '',
    patient_age: '',
    date_prescription: new Date().toISOString().split('T')[0],
    date_expiration: '',
    notes: '',
  });
  const [lignes, setLignes] = useState<LigneForm[]>([
    { id: 1, medicament_nom: '', dosage: '', posologie: '', quantite_prescrite: '1' },
  ]);
  const [saving, setSaving] = useState(false);
  const [nextId, setNextId] = useState(2);
 
  useEffect(() => {
    Promise.all([clientService.getClients(), produitService.getProduits()])
      .then(([cRes, pRes]) => {
        setClients(cRes.data);
        setProduits(pRes.data);
      });
  }, []);
 
  const updateLigne = (id: number, key: keyof LigneForm, val: any) => {
    setLignes(ls => ls.map(l => l.id === id ? { ...l, [key]: val } : l));
  };
 
  const addLigne = () => {
    setLignes(ls => [...ls, { id: nextId, medicament_nom: '', dosage: '', posologie: '', quantite_prescrite: '1' }]);
    setNextId(n => n + 1);
  };
 
  const removeLigne = (id: number) => {
    if (lignes.length === 1) return;
    setLignes(ls => ls.filter(l => l.id !== id));
  };
 
  // Auto-remplir le nom du médicament depuis le produit sélectionné
  const linkProduit = (ligneId: number, produit: Produit) => {
    setLignes(ls => ls.map(l => l.id === ligneId
      ? { ...l, id_produit: produit.id, medicament_nom: produit.nom }
      : l
    ));
  };
 
  const handleSave = async () => {
    if (!form.date_prescription) {
      Alert.alert('Erreur', 'La date de prescription est requise');
      return;
    }
    const lignesValides = lignes.filter(l => l.medicament_nom.trim());
    if (lignesValides.length === 0) {
      Alert.alert('Erreur', 'Ajoutez au moins un médicament');
      return;
    }
 
    setSaving(true);
    try {
      await ordonnanceService.createOrdonnance({
        id_client: selectedClient?.id,
        medecin_nom: form.medecin_nom || undefined,
        medecin_telephone: form.medecin_telephone || undefined,
        specialite: form.specialite || undefined,
        patient_nom: form.patient_nom || undefined,
        patient_age: form.patient_age ? parseInt(form.patient_age) : undefined,
        date_prescription: form.date_prescription,
        date_expiration: form.date_expiration || undefined,
        notes: form.notes || undefined,
        lignes: lignesValides.map(l => ({
          id_produit: l.id_produit,
          medicament_nom: l.medicament_nom,
          dosage: l.dosage || undefined,
          posologie: l.posologie || undefined,
          quantite_prescrite: parseInt(l.quantite_prescrite) || 1,
        })),
      });
      Alert.alert('Succès', 'Ordonnance enregistrée !', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur création');
    } finally {
      setSaving(false);
    }
  };
 
  const filteredClients = clientSearch
    ? clients.filter(c => c.nom.toLowerCase().includes(clientSearch.toLowerCase()))
    : clients.slice(0, 8);
 
  const filteredProduits = (search: string) =>
    search
      ? produits.filter(p => p.nom.toLowerCase().includes(search.toLowerCase())).slice(0, 5)
      : [];
 
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <View style={ao.header}>
        <TouchableOpacity onPress={router.back}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={ao.title}>Nouvelle ordonnance</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color={COLORS.primary} size="small" /> : (
            <Text style={ao.saveText}>Enregistrer</Text>
          )}
        </TouchableOpacity>
      </View>
 
      <ScrollView contentContainerStyle={ao.body} keyboardShouldPersistTaps="handled">
 
        {/* Client */}
        <Text style={ao.section}>Patient / Client</Text>
        {selectedClient ? (
          <View style={ao.selectedItem}>
            <Text style={ao.selectedNom}>{selectedClient.nom}</Text>
            <TouchableOpacity onPress={() => setSelectedClient(null)}>
              <Ionicons name="close-circle" size={20} color={COLORS.gray} />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <TouchableOpacity style={ao.searchTrigger} onPress={() => setShowClientSearch(!showClientSearch)}>
              <Ionicons name="person-add-outline" size={18} color={COLORS.primary} />
              <Text style={ao.searchTriggerText}>Associer un client (optionnel)</Text>
            </TouchableOpacity>
            {showClientSearch && (
              <>
                <TextInput style={ao.input} placeholder="Rechercher un client..."
                  value={clientSearch} onChangeText={setClientSearch} autoFocus />
                <View style={ao.dropList}>
                  {filteredClients.map(c => (
                    <TouchableOpacity key={c.id} style={ao.dropItem}
                      onPress={() => { setSelectedClient(c); setShowClientSearch(false); setClientSearch(''); }}>
                      <Text style={ao.dropItemText}>{c.nom}</Text>
                      {c.telephone && <Text style={ao.dropItemSub}>{c.telephone}</Text>}
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
          </>
        )}
        <TextInput style={ao.input} placeholder="Nom du patient (si différent)"
          value={form.patient_nom} onChangeText={v => setForm(f => ({ ...f, patient_nom: v }))} />
        <TextInput style={ao.input} placeholder="Âge du patient"
          value={form.patient_age} onChangeText={v => setForm(f => ({ ...f, patient_age: v }))}
          keyboardType="number-pad" />
 
        {/* Prescripteur */}
        <Text style={ao.section}>Prescripteur</Text>
        <TextInput style={ao.input} placeholder="Nom du médecin"
          value={form.medecin_nom} onChangeText={v => setForm(f => ({ ...f, medecin_nom: v }))} />
        <TextInput style={ao.input} placeholder="Téléphone"
          value={form.medecin_telephone} onChangeText={v => setForm(f => ({ ...f, medecin_telephone: v }))}
          keyboardType="phone-pad" />
        <TextInput style={ao.input} placeholder="Spécialité"
          value={form.specialite} onChangeText={v => setForm(f => ({ ...f, specialite: v }))} />
 
        {/* Dates */}
        <Text style={ao.section}>Dates</Text>
        <View style={ao.row}>
          <View style={{ flex: 1 }}>
            <Text style={ao.label}>Date prescription *</Text>
            <TextInput style={ao.input} placeholder="YYYY-MM-DD"
              value={form.date_prescription} onChangeText={v => setForm(f => ({ ...f, date_prescription: v }))} />
          </View>
          <View style={{ flex: 1, marginLeft: 8 }}>
            <Text style={ao.label}>Date expiration</Text>
            <TextInput style={ao.input} placeholder="YYYY-MM-DD"
              value={form.date_expiration} onChangeText={v => setForm(f => ({ ...f, date_expiration: v }))} />
          </View>
        </View>
 
        {/* Médicaments */}
        <View style={ao.lignesHeader}>
          <Text style={ao.section}>Médicaments prescrits</Text>
          <TouchableOpacity style={ao.addLigneBtn} onPress={addLigne}>
            <Ionicons name="add" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
 
        {lignes.map((ligne, idx) => (
          <LigneOrdonnanceForm
            key={ligne.id}
            ligne={ligne}
            index={idx}
            produits={produits}
            onUpdate={(key, val) => updateLigne(ligne.id, key, val)}
            onRemove={() => removeLigne(ligne.id)}
            onLinkProduit={(p) => linkProduit(ligne.id, p)}
            canRemove={lignes.length > 1}
          />
        ))}
 
        <TextInput style={[ao.input, { height: 70, marginTop: 12 }]} placeholder="Notes..."
          value={form.notes} onChangeText={v => setForm(f => ({ ...f, notes: v }))} multiline />
      </ScrollView>
    </View>
  );
}
 
// Sous-composant pour chaque ligne de médicament
function LigneOrdonnanceForm({
  ligne, index, produits, onUpdate, onRemove, onLinkProduit, canRemove
}: LigneOrdonnanceFormProps) {
  const [showProdSearch, setShowProdSearch] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = search
    ? produits.filter((p: Produit) => p.nom.toLowerCase().includes(search.toLowerCase())).slice(0, 5)
    : [];
 
  return (
    <View style={ao.ligneCard}>
      <View style={ao.ligneCardHeader}>
        <Text style={ao.ligneNum}>Médicament {index + 1}</Text>
        {canRemove && (
          <TouchableOpacity onPress={onRemove}>
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
          </TouchableOpacity>
        )}
      </View>
 
      {/* Lien produit */}
      {ligne.id_produit ? (
        <View style={ao.linkedProduit}>
          <Ionicons name="link" size={14} color={COLORS.primary} />
          <Text style={ao.linkedText}>Lié à: {ligne.medicament_nom}</Text>
          <TouchableOpacity onPress={() => { onUpdate('id_produit', undefined); setSearch(''); }}>
            <Ionicons name="unlink" size={14} color={COLORS.gray} />
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <TouchableOpacity style={ao.linkBtn} onPress={() => setShowProdSearch(!showProdSearch)}>
            <Ionicons name="cube-outline" size={14} color={COLORS.info} />
            <Text style={ao.linkBtnText}>Lier à un produit en stock (optionnel)</Text>
          </TouchableOpacity>
          {showProdSearch && (
            <>
              <TextInput style={ao.input} placeholder="Nom du produit..."
                value={search} onChangeText={setSearch} />
              {filtered.map((p: Produit) => (
                <TouchableOpacity key={p.id} style={ao.dropItem}
                  onPress={() => { onLinkProduit(p); setShowProdSearch(false); setSearch(''); }}>
                  <Text style={ao.dropItemText}>{p.nom}</Text>
                </TouchableOpacity>
              ))}
            </>
          )}
        </>
      )}
 
      <TextInput style={ao.input} placeholder="Nom du médicament *"
        value={ligne.medicament_nom} onChangeText={v => onUpdate('medicament_nom', v)} />
      <View style={ao.row}>
        <TextInput style={[ao.input, { flex: 1 }]} placeholder="Dosage (ex: 500mg)"
          value={ligne.dosage} onChangeText={v => onUpdate('dosage', v)} />
        <TextInput style={[ao.input, { width: 80, marginLeft: 8 }]} placeholder="Qté"
          value={ligne.quantite_prescrite} onChangeText={v => onUpdate('quantite_prescrite', v)}
          keyboardType="number-pad" />
      </View>
      <TextInput style={ao.input} placeholder="Posologie (ex: 1 cp 3×/jour pendant 7 jours)"
        value={ligne.posologie} onChangeText={v => onUpdate('posologie', v)} />
    </View>
  );
}
 
const ao = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  saveText: { fontSize: 15, color: COLORS.primary, fontWeight: '600' },
  body: { padding: 16, paddingBottom: 40 },
  section: { fontSize: 12, fontWeight: '700', color: COLORS.gray, marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.8 },
  label: { fontSize: 12, color: COLORS.gray, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 11, fontSize: 15, backgroundColor: '#fff', marginBottom: 8, color: COLORS.secondary },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  selectedItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 8, padding: 10, marginBottom: 8 },
  selectedNom: { fontSize: 14, color: COLORS.primary, fontWeight: '600', flex: 1 },
  searchTrigger: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, marginBottom: 8 },
  searchTriggerText: { fontSize: 14, color: COLORS.primary },
  dropList: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, maxHeight: 160, overflow: 'hidden', marginBottom: 8 },
  dropItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  dropItemText: { fontSize: 14, color: COLORS.secondary },
  dropItemSub: { fontSize: 11, color: COLORS.gray },
  lignesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 8 },
  addLigneBtn: { backgroundColor: COLORS.primary, width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  ligneCard: { backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 10, elevation: 1, borderLeftWidth: 3, borderLeftColor: COLORS.primary },
  ligneCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  ligneNum: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  linkedProduit: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primaryLight, borderRadius: 6, padding: 6, marginBottom: 8 },
  linkedText: { flex: 1, fontSize: 12, color: COLORS.primary },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6, marginBottom: 6 },
  linkBtnText: { fontSize: 12, color: COLORS.info },
});
 



// ─────────────────────────────────────────────