//app/(app)/clients/[id]/modifier.tsx
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { clientService } from '../../../../src/services/clientService';
import { parseId } from '../../../../src/utils/parseId';
import { COLORS } from '../../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
//import { useBackNavigation } from '@/src/hooks/useBackNavigation';
 
export default function ModifierClientScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clientId = parseId(id);
 
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [nom, setNom] = useState('');
  const [telephone, setTelephone] = useState('');
  const [email, setEmail] = useState('');
  const [adresse, setAdresse] = useState('');
  const [notes, setNotes] = useState('');
  // const { goBack } = useBackNavigation('/(app)/clients');
 
  useEffect(() => {
    if (!clientId) { Alert.alert('Erreur', 'ID invalide'); history.goBack(); return; }
    clientService.getClient(clientId)
      .then(res => {
        const c = res.data;
        setNom(c.nom || '');
        setTelephone(c.telephone || '');
        setEmail(c.email || '');
        setAdresse(c.adresse || '');
        setNotes(c.notes || '');
      })
      .catch(() => { Alert.alert('Erreur', 'Client introuvable'); history.goBack(); })
      .finally(() => setLoading(false));
  }, [clientId]);
 
  const handleSave = async () => {
    if (!nom.trim()) { Alert.alert('Erreur', 'Le nom est requis'); return; }
    setSaving(true);
    try {
      await clientService.updateClient(clientId!, {
        nom: nom.trim(),
        telephone: telephone.trim() || undefined,
        email: email.trim() || undefined,
        adresse: adresse.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      Alert.alert('✅', 'Client mis à jour', [
        { text: 'OK', onPress: () => history.goBack() },
      ]);
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Erreur lors de la mise à jour');
    } finally {
      setSaving(false);
    }
  };
 
  if (loading) return <View style={mc.centered}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
 
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={mc.header}>
        <TouchableOpacity onPress={() => history.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={mc.title}>Modifier le client</Text>
        <TouchableOpacity style={mc.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={mc.saveBtnText}>Enregistrer</Text>}
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={mc.body} keyboardShouldPersistTaps="handled">
        {[
          { label: 'Nom *', value: nom, set: setNom, placeholder: 'Nom complet', autoCapitalize: 'words' as const },
          { label: 'Téléphone', value: telephone, set: setTelephone, placeholder: '034 XX XXX XX', keyboardType: 'phone-pad' as const },
          { label: 'Email', value: email, set: setEmail, placeholder: 'email@exemple.com', keyboardType: 'email-address' as const, autoCapitalize: 'none' as const },
          { label: 'Adresse', value: adresse, set: setAdresse, placeholder: 'Adresse complète' },
          { label: 'Notes', value: notes, set: setNotes, placeholder: 'Notes internes...', multiline: true },
        ].map(field => (
          <View key={field.label} style={mc.fieldGroup}>
            <Text style={mc.fieldLabel}>{field.label}</Text>
            <TextInput
              style={[mc.input, field.multiline && { height: 80, textAlignVertical: 'top' }]}
              value={field.value}
              onChangeText={field.set}
              placeholder={field.placeholder}
              keyboardType={field.keyboardType}
              autoCapitalize={field.autoCapitalize}
              multiline={field.multiline}
            />
          </View>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
 
const mc = StyleSheet.create({
  centered:     { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:        { fontSize: 17, fontWeight: '700', color: COLORS.secondary, flex: 1, textAlign: 'center' },
  saveBtn:      { backgroundColor: COLORS.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  saveBtnText:  { color: '#fff', fontWeight: '700', fontSize: 14 },
  body:         { padding: 16 },
  fieldGroup:   { marginBottom: 14 },
  fieldLabel:   { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  input:        { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 12, fontSize: 15, color: COLORS.secondary, backgroundColor: '#fff' },
});


