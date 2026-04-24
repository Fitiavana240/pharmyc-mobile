// app/(app)/mon-compte/pharmacie.tsx — MODIFICATION PHARMACIE
// Accessible depuis Mon Compte → "Modifier la pharmacie"
// ============================================================
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, Image, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { pharmacieService } from '../../../src/services/pharmacieService';
import { DeviseSelector } from '../../../src/components/shared/DeviseSelector';
import { useAuth } from '../../../src/context/AuthContext';
import { COLORS } from '../../../src/constants/colors';
import { API_BASE_URL } from '../../../src/constants/config';
import { useDevise } from '@/src/context/DeviseContext';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';
import { PhoneInput } from '@/src/components/shared/PhoneInput';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';
 
export default function ModifierPharmacieScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  //const { goBack } = useBackNavigation('/(app)/mon-compte');
  const { user }       = useAuth();
  const { setDevise }  = useDevise();
 
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [pharmacieId, setPharmacieId] = useState<number | null>(null);
 
  // Champs
  const [nom, setNom]           = useState('');
  const [email, setEmail]       = useState('');
  const [nif, setNif]           = useState('');
  const [stat, setStat]         = useState('');
  const [adresse, setAdresse]   = useState('');
  const [telephone, setTelephone] = useState('');
  const [devise, setDeviseLocal]  = useState('MGA');
  const [logoUrl, setLogoUrl]   = useState<string | null>(null);
  const [newLogoUri, setNewLogoUri] = useState<string | null>(null);
 
  useEffect(() => {
    pharmacieService.getMyPharmacie()
      .then(res => {
        const p = res.data || res;
        if (!p || !p.id) { Alert.alert('Erreur', 'Pharmacie introuvable'); history.goBack(); return; }
        setPharmacieId(p.id);
        setNom(p.nom || '');
        setEmail(p.email || '');
        setNif(p.nif || '');
        setStat(p.stat || '');
        setAdresse(p.adresse || '');
        setTelephone(p.telephone || '');
        setDeviseLocal(p.devise || 'MGA');
        setLogoUrl(p.logo || null);
      })
      .catch(() => { Alert.alert('Erreur', 'Impossible de charger la pharmacie'); history.goBack(); })
      .finally(() => setLoading(false));
  }, []);
 
  const pickLogo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission refusée', 'Autorisez l\'accès à la galerie');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setNewLogoUri(result.assets[0].uri);
    }
  };
 
  const handleSave = async () => {
    if (!nom.trim())   { Alert.alert('Erreur', 'Le nom est requis'); return; }
    if (!email.trim()) { Alert.alert('Erreur', 'L\'email est requis'); return; }
    if (!pharmacieId)  return;
 
    
  setSaving(true);
  try {
    // 1. Mise à jour des infos
    await pharmacieService.updatePharmacie(pharmacieId, {
      nom: nom.trim(),
      email: email.trim().toLowerCase(),
      nif: nif.trim() || undefined,
      stat: stat.trim() || undefined,
      adresse: adresse.trim() || undefined,
      telephone: telephone || undefined,
      devise: devise,
    });

    // 2. Upload du logo (si sélectionné)
    if (newLogoUri) {
      const ext = newLogoUri.split('?')[0].split('.').pop() || 'jpg'; // plus robuste
      const fileObj = {
        uri: newLogoUri,
        name: `logo_${pharmacieId}.${ext}`,
        type: `image/${ext}`,
      };
      await pharmacieService.uploadLogo(pharmacieId, fileObj);
    }

    // 3. Mise à jour de la devise dans le contexte global
    setDevise(devise);

    Alert.alert('✅ Pharmacie mise à jour', '', [
      { text: 'OK', onPress: () => history.goBack() },
    ]);
  } catch (e: any) {
    Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la mise à jour');
  } finally {
    setSaving(false);
  }
};
 
  const afficherLogo = newLogoUri || (logoUrl ? `${API_BASE_URL}${logoUrl}` : null);
 
  if (loading) {
    return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  }
 
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View style={mp.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={mp.title}>Modifier la pharmacie</Text>
        <TouchableOpacity style={mp.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={mp.saveBtnText}>Enregistrer</Text>}
        </TouchableOpacity>
      </View>
 
      <ScrollView contentContainerStyle={mp.body} keyboardShouldPersistTaps="handled">
 
        {/* ── Logo ── */}
        <Text style={mp.sectionTitle}>Logo de la pharmacie</Text>
        <View style={mp.logoWrap}>
          <TouchableOpacity style={mp.logoBox} onPress={pickLogo} activeOpacity={0.8}>
            {afficherLogo ? (
              <Image source={{ uri: afficherLogo }} style={mp.logo} resizeMode="cover" />
            ) : (
              <View style={mp.logoPlaceholder}>
                <Ionicons name="business" size={40} color="#7f8c8d" />
                <Text style={mp.logoPlaceholderText}>Appuyer pour ajouter</Text>
              </View>
            )}
          </TouchableOpacity>
          <View style={mp.logoBtns}>
            <TouchableOpacity style={mp.logoBtn} onPress={pickLogo}>
              <Ionicons name="image-outline" size={16} color={COLORS.primary} />
              <Text style={mp.logoBtnText}>{afficherLogo ? 'Changer' : 'Ajouter'}</Text>
            </TouchableOpacity>
            {afficherLogo && (
              <TouchableOpacity style={[mp.logoBtn, { backgroundColor: '#fdedec' }]}
                onPress={() => { setNewLogoUri(null); setLogoUrl(null); }}>
                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                <Text style={[mp.logoBtnText, { color: COLORS.danger }]}>Supprimer</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
 
        {/* ── Informations ── */}
        <Text style={mp.sectionTitle}>Informations générales</Text>
        {[
          { label: 'Nom *',    value: nom,     set: setNom,     placeholder: 'Nom de la pharmacie' },
          { label: 'Email *',  value: email,   set: setEmail,   placeholder: 'Email', kbType: 'email-address', cap: 'none' },
          { label: 'NIF',      value: nif,     set: setNif,     placeholder: 'Numéro d\'identification fiscale' },
          { label: 'STAT',     value: stat,    set: setStat,    placeholder: 'Numéro statistique' },
          { label: 'Adresse',  value: adresse, set: setAdresse, placeholder: 'Adresse complète', multi: true },
        ].map(f => (
          <View key={f.label} style={mp.field}>
            <Text style={mp.label}>{f.label}</Text>
            <TextInput
              style={[mp.input, f.multi && { height: 70, textAlignVertical: 'top' }]}
              value={f.value}
              onChangeText={f.set}
              placeholder={f.placeholder}
              keyboardType={f.kbType as any}
              autoCapitalize={f.cap as any}
              multiline={f.multi}
            />
          </View>
        ))}
 
        {/* Téléphone */}
        <PhoneInput
          label="Téléphone"
          value={telephone}
          onChange={setTelephone}
          defaultCountry="MG"
        />
 
        {/* ── Devise ── */}
        <Text style={mp.sectionTitle}>Devise</Text>
        <DeviseSelector
          label="Devise de la pharmacie *"
          value={devise}
          onChange={setDeviseLocal}
          required
        />
        <View style={mp.deviseInfo}>
          <Ionicons name="information-circle-outline" size={16} color={COLORS.primary} />
          <Text style={mp.deviseInfoText}>
            Tous les prix s'afficheront en {devise} dans toute l'application
          </Text>
        </View>
 
        <View style={{ height: 50 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
 
const mp = StyleSheet.create({
  header:              { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:               { fontSize: 17, fontWeight: '700', color: COLORS.secondary, flex: 1, marginLeft: 12 },
  saveBtn:             { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  saveBtnText:         { color: '#fff', fontWeight: '700', fontSize: 14 },
  body:                { padding: 16 },
  sectionTitle:        { fontSize: 11, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 1, marginTop: 20, marginBottom: 12 },
  logoWrap:            { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 8 },
  logoBox:             { width: 100, height: 100, borderRadius: 16, overflow: 'hidden', backgroundColor: COLORS.grayLight },
  logo:                { width: '100%', height: '100%' },
  logoPlaceholder:     { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 4, borderWidth: 2, borderColor: COLORS.border, borderStyle: 'dashed', borderRadius: 16 },
  logoPlaceholderText: { fontSize: 11, color: COLORS.gray, textAlign: 'center' },
  logoBtns:            { flex: 1, gap: 8 },
  logoBtn:             { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primaryLight, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  logoBtnText:         { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  field:               { marginBottom: 12 },
  label:               { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  input:               { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 12, fontSize: 15, color: COLORS.secondary, backgroundColor: '#fff' },
  deviseInfo:          { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primaryLight, borderRadius: 8, padding: 10, marginTop: -6 },
  deviseInfoText:      { fontSize: 12, color: COLORS.primary, flex: 1 },
});