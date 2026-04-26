
//ap/(app)/clients/ajouter.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet,
  TouchableOpacity, ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { clientService } from '../../../src/services/clientService';
import { showSuccess, showError } from '../../../src/utils/notification';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

 
export default function AjouterClientScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const [form, setForm] = useState({
    nom: '',
    telephone: '',
    email: '',
    adresse: '',
  });
  const [saving, setSaving] = useState(false);
  //const { goBack } = useBackNavigation('/(app)/clients');
  const update = (key: string, val: string) =>
    setForm(f => ({ ...f, [key]: val }));
 
  const handleSave = async () => {
    if (!form.nom.trim()) {
      showError('Le nom du client est requis');
      return;
    }
    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) {
      showError('Adresse email invalide');
      return;
    }
 
    setSaving(true);
    try {
      const res = await clientService.createClient({
        nom: form.nom.trim(),
        telephone: form.telephone.trim() || undefined,
        email: form.email.trim() || undefined,
        adresse: form.adresse.trim() || undefined,
      });
      showSuccess(`Client "${res.data.nom}" créé !`);
      history.replace(`/(app)/clients/${res.data.id}`);
    } catch (error: any) {
      showError(error.message);
    } finally {
      setSaving(false);
    }
  };
 
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        {/* Header */}
        <View style={ac.header}>
          <TouchableOpacity onPress={() => history.goBack()}>
            <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
          </TouchableOpacity>
          <Text style={ac.title}>Nouveau client</Text>
          <TouchableOpacity onPress={handleSave} disabled={saving}>
            {saving
              ? <ActivityIndicator color={COLORS.primary} size="small" />
              : <Text style={ac.saveText}>Enregistrer</Text>
            }
          </TouchableOpacity>
        </View>
 
        <ScrollView contentContainerStyle={ac.body} keyboardShouldPersistTaps="handled">
          {/* Avatar preview */}
          <View style={ac.previewCard}>
            <View style={ac.previewAvatar}>
              <Text style={ac.previewAvatarText}>
                {form.nom ? form.nom.charAt(0).toUpperCase() : '?'}
              </Text>
            </View>
            <Text style={ac.previewNom}>{form.nom || 'Nom du client'}</Text>
          </View>
 
          {/* Champs */}
          <Text style={ac.section}>Informations *</Text>
 
          <View style={ac.inputGroup}>
            <Ionicons name="person-outline" size={18} color={COLORS.gray} style={ac.inputIcon} />
            <TextInput
              style={ac.input}
              placeholder="Nom complet *"
              value={form.nom}
              onChangeText={v => update('nom', v)}
              autoCapitalize="words"
              returnKeyType="next"
            />
          </View>
 
          <Text style={ac.section}>Contact</Text>
 
          <View style={ac.inputGroup}>
            <Ionicons name="call-outline" size={18} color={COLORS.gray} style={ac.inputIcon} />
            <TextInput
              style={ac.input}
              placeholder="Téléphone"
              value={form.telephone}
              onChangeText={v => update('telephone', v)}
              keyboardType="phone-pad"
              returnKeyType="next"
            />
          </View>
 
          <View style={ac.inputGroup}>
            <Ionicons name="mail-outline" size={18} color={COLORS.gray} style={ac.inputIcon} />
            <TextInput
              style={ac.input}
              placeholder="Email"
              value={form.email}
              onChangeText={v => update('email', v)}
              keyboardType="email-address"
              autoCapitalize="none"
              returnKeyType="next"
            />
          </View>
 
          <Text style={ac.section}>Adresse</Text>
 
          <View style={[ac.inputGroup, { alignItems: 'flex-start' }]}>
            <Ionicons name="location-outline" size={18} color={COLORS.gray} style={[ac.inputIcon, { marginTop: 13 }]} />
            <TextInput
              style={[ac.input, { height: 80, textAlignVertical: 'top', paddingTop: 12 }]}
              placeholder="Adresse complète"
              value={form.adresse}
              onChangeText={v => update('adresse', v)}
              multiline
            />
          </View>
 
          {/* Bouton principal */}
          <TouchableOpacity
            style={[ac.saveBtn, saving && { opacity: 0.7 }]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="person-add-outline" size={20} color="#fff" />
                <Text style={ac.saveBtnText}>Créer le client</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
 
const ac = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  saveText: { fontSize: 15, color: COLORS.primary, fontWeight: '600' },
  body: { padding: 16, paddingBottom: 40 },
  previewCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 24,
    alignItems: 'center', marginBottom: 16,
    elevation: 1,
  },
  previewAvatar: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center', alignItems: 'center', marginBottom: 10,
  },
  previewAvatarText: { fontSize: 28, fontWeight: 'bold', color: COLORS.primary },
  previewNom: { fontSize: 16, color: COLORS.gray },
  section: {
    fontSize: 12, fontWeight: '700', color: COLORS.gray,
    textTransform: 'uppercase', letterSpacing: 0.8,
    marginBottom: 8, marginTop: 16,
  },
  inputGroup: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 10,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 12, marginBottom: 10,
  },
  inputIcon: { marginRight: 10 },
  input: {
    flex: 1, fontSize: 15, color: COLORS.secondary,
    paddingVertical: 12,
  },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: COLORS.primary,
    borderRadius: 12, padding: 16, marginTop: 24,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});



 
// ─────────────────────────────────────────────