
// app/(app)/employes/ajouter.tsx — AVEC PhoneInput
// ============================================================
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { utilisateurService } from '../../../src/services/utilisateurService';
import { roleService } from '../../../src/services/roleService';
import { PhoneInput } from '../../../src/components/shared/PhoneInput';
import { Role } from '../../../src/types';
import { COLORS } from '../../../src/constants/colors';
//import { useBackNavigation } from '../../../src/hooks/useBackNavigation';
 
export default function AjouterEmployeScreen() {
  const router = useRouter();
  //const { goBack } = useBackNavigation('/(app)/employes');
  const [roles, setRoles]     = useState<Role[]>([]);
  const [saving, setSaving]   = useState(false);
  const [showMdp, setShowMdp] = useState(false);
 
  const [nom, setNom]               = useState('');
  const [email, setEmail]           = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [telephone, setTelephone]   = useState('');
  const [idRole, setIdRole]         = useState(0);
 
  useEffect(() => {
    roleService.getRoles()
      .then(res => {
        setRoles(res.data.filter((r: Role) => !['admin', 'proprietaire'].includes(r.name)));
      })
      .catch(() => Alert.alert('Erreur', 'Impossible de charger les rôles'));
  }, []);
 
  const handleSave = async () => {
    if (!nom.trim())              { Alert.alert('Erreur', 'Le nom est requis'); return; }
    if (!email.trim())            { Alert.alert('Erreur', 'L\'email est requis'); return; }
    if (!motDePasse)              { Alert.alert('Erreur', 'Le mot de passe est requis'); return; }
    if (motDePasse.length < 6)    { Alert.alert('Erreur', 'Mot de passe : minimum 6 caractères'); return; }
    if (!idRole)                  { Alert.alert('Erreur', 'Sélectionnez un rôle'); return; }
 
    setSaving(true);
    try {
      await utilisateurService.addEmploye({
        nom:          nom.trim(),
        email:        email.trim().toLowerCase(),
        mot_de_passe: motDePasse,
        id_role:      idRole,
        telephone:    telephone || undefined,
      });
      Alert.alert('✅ Employé ajouté', `${nom} a été créé avec succès.`, [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la création');
    } finally {
      setSaving(false);
    }
  };
 
  const ROLE_ICONS: Record<string, string> = {
    vendeur: 'cart', caissier: 'cash', gestionnaire_stock: 'cube',
  };
  const ROLE_COLORS: Record<string, string> = {
    vendeur: '#2980b9', caissier: '#e67e22', gestionnaire_stock: '#8e44ad',
  };
  const ROLE_LABELS: Record<string, string> = {
    vendeur: 'Vendeur', caissier: 'Caissier', gestionnaire_stock: 'Gest. Stock',
  };
  const ROLE_DESC: Record<string, string> = {
    vendeur: 'Créer des ventes, voir clients et ordonnances',
    caissier: 'Encaisser les ventes, gérer les paiements',
    gestionnaire_stock: 'Gérer stocks, fournisseurs et entrées',
  };
 
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View style={a.header}>
        <TouchableOpacity onPress={router.back} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={a.title}>Ajouter un employé</Text>
        <TouchableOpacity style={a.saveBtn} onPress={handleSave} disabled={saving}>
          {saving
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={a.saveBtnText}>Créer</Text>
          }
        </TouchableOpacity>
      </View>
 
      <ScrollView contentContainerStyle={a.body} keyboardShouldPersistTaps="handled">
 
        {/* Nom */}
        <Text style={a.sectionTitle}>Informations</Text>
        <View style={a.field}>
          <Text style={a.label}>Nom complet *</Text>
          <TextInput
            style={a.input}
            value={nom}
            onChangeText={setNom}
            placeholder="Ex: Jean Dupont"
            autoCapitalize="words"
          />
        </View>
 
        {/* Email */}
        <View style={a.field}>
          <Text style={a.label}>Email *</Text>
          <TextInput
            style={a.input}
            value={email}
            onChangeText={setEmail}
            placeholder="email@pharmacie.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>
 
        {/* Téléphone avec sélecteur pays */}
        <PhoneInput
          label="Téléphone"
          value={telephone}
          onChange={setTelephone}
          defaultCountry="MG"   // Madagascar par défaut
        />
 
        {/* Mot de passe */}
        <Text style={a.sectionTitle}>Accès</Text>
        <View style={a.field}>
          <Text style={a.label}>Mot de passe * (min 6 caractères)</Text>
          <View style={a.mdpRow}>
            <TextInput
              style={[a.input, { flex: 1, borderTopRightRadius: 0, borderBottomRightRadius: 0, borderRightWidth: 0 }]}
              value={motDePasse}
              onChangeText={setMotDePasse}
              placeholder="Mot de passe provisoire"
              secureTextEntry={!showMdp}
            />
            <TouchableOpacity style={a.eyeBtn} onPress={() => setShowMdp(v => !v)}>
              <Ionicons name={showMdp ? 'eye-off' : 'eye'} size={20} color={COLORS.gray} />
            </TouchableOpacity>
          </View>
        </View>
 
        {/* Rôle */}
        <Text style={a.sectionTitle}>Rôle *</Text>
        <View style={a.rolesGrid}>
          {roles.map(r => {
            const selected = idRole === r.id;
            const color = ROLE_COLORS[r.name] || COLORS.primary;
            return (
              <TouchableOpacity
                key={r.id}
                style={[a.roleCard, selected && { borderColor: color, backgroundColor: color + '10' }]}
                onPress={() => setIdRole(r.id)}
              >
                <View style={[a.roleIcon, { backgroundColor: selected ? color : COLORS.grayLight }]}>
                  <Ionicons name={(ROLE_ICONS[r.name] || 'person') as any} size={20} color={selected ? '#fff' : COLORS.gray} />
                </View>
                <View style={a.roleInfo}>
                  <Text style={[a.roleLabel, selected && { color, fontWeight: '700' }]}>
                    {ROLE_LABELS[r.name] || r.name}
                  </Text>
                  <Text style={a.roleDesc}>{ROLE_DESC[r.name] || ''}</Text>
                </View>
                {selected && <Ionicons name="checkmark-circle" size={20} color={color} />}
              </TouchableOpacity>
            );
          })}
        </View>
 
        <View style={{ height: 50 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
 
const a = StyleSheet.create({
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:       { fontSize: 17, fontWeight: '700', color: COLORS.secondary, flex: 1, marginLeft: 12 },
  saveBtn:     { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  body:        { padding: 16 },
  sectionTitle:{ fontSize: 11, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 1, marginTop: 18, marginBottom: 10 },
  field:       { marginBottom: 14 },
  label:       { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  input:       { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 12, fontSize: 15, color: COLORS.secondary, backgroundColor: '#fff' },
  mdpRow:      { flexDirection: 'row', alignItems: 'center' },
  eyeBtn:      { borderWidth: 1.5, borderColor: COLORS.border, borderTopRightRadius: 10, borderBottomRightRadius: 10, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: COLORS.grayLight },
  rolesGrid:   { gap: 10 },
  roleCard:    { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 12, padding: 14, backgroundColor: '#fff' },
  roleIcon:    { width: 42, height: 42, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  roleInfo:    { flex: 1 },
  roleLabel:   { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  roleDesc:    { fontSize: 11, color: COLORS.gray, marginTop: 2 },
});