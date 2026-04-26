import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fournisseurService } from '../../../src/services/fournisseurService';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '../../../src/context/NavigationHistoryContext';

export default function AjouterFournisseurScreen() {
  const history = useNavigationHistory();

  const [form, setForm] = useState({
    nom: '',
    email: '',
    telephone: '',
    adresse: '',
    contact_nom: '',
    nif: '',
    conditions_paiement: '',
    delai_livraison: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.nom.trim()) {
      Alert.alert('Erreur', 'Le nom du fournisseur est requis');
      return;
    }
    setSaving(true);
    try {
      await fournisseurService.createFournisseur({
        nom: form.nom.trim(),
        email: form.email || undefined,
        telephone: form.telephone || undefined,
        adresse: form.adresse || undefined,
        contact_nom: form.contact_nom || undefined,
        nif: form.nif || undefined,
        conditions_paiement: form.conditions_paiement || undefined,
        delai_livraison: form.delai_livraison ? parseInt(form.delai_livraison, 10) : undefined,
        notes: form.notes || undefined,
        actif: true,
      });
      Alert.alert('Succès', 'Fournisseur créé avec succès', [
        { text: 'OK', onPress: () => history.replace('/(app)/fournisseurs') },
      ]);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la création');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Nouveau fournisseur</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>Enregistrer</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Nom *</Text>
          <TextInput style={styles.input} value={form.nom} onChangeText={v => setForm(f => ({ ...f, nom: v }))} placeholder="Nom du fournisseur" />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Email</Text>
          <TextInput style={styles.input} value={form.email} onChangeText={v => setForm(f => ({ ...f, email: v }))} placeholder="email@fournisseur.com" keyboardType="email-address" autoCapitalize="none" />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Téléphone</Text>
          <TextInput style={styles.input} value={form.telephone} onChangeText={v => setForm(f => ({ ...f, telephone: v }))} placeholder="Téléphone" keyboardType="phone-pad" />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Adresse</Text>
          <TextInput style={styles.input} value={form.adresse} onChangeText={v => setForm(f => ({ ...f, adresse: v }))} placeholder="Adresse" />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Nom du contact</Text>
          <TextInput style={styles.input} value={form.contact_nom} onChangeText={v => setForm(f => ({ ...f, contact_nom: v }))} placeholder="Personne de contact" />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>NIF</Text>
          <TextInput style={styles.input} value={form.nif} onChangeText={v => setForm(f => ({ ...f, nif: v }))} placeholder="NIF" />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Conditions de paiement</Text>
          <TextInput style={styles.input} value={form.conditions_paiement} onChangeText={v => setForm(f => ({ ...f, conditions_paiement: v }))} placeholder="Ex: 30 jours fin de mois" />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Délai de livraison (jours)</Text>
          <TextInput style={styles.input} value={form.delai_livraison} onChangeText={v => setForm(f => ({ ...f, delai_livraison: v }))} placeholder="7" keyboardType="number-pad" />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Notes</Text>
          <TextInput style={[styles.input, { height: 80, textAlignVertical: 'top' }]} value={form.notes} onChangeText={v => setForm(f => ({ ...f, notes: v }))} placeholder="Notes" multiline />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 55,
    paddingBottom: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary, flex: 1, marginLeft: 12 },
  saveBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  body: { padding: 16, paddingBottom: 40 },
  field: { marginBottom: 16 },
  fieldLabel: { fontSize: 14, fontWeight: '500', color: COLORS.secondary, marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.secondary,
    backgroundColor: '#fff',
  },
});