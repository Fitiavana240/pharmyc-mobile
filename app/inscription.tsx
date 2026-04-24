// app/inscription.tsx — Pharmy-C v4.3

import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, TouchableOpacity,
  ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter }  from 'expo-router';
import { Ionicons }   from '@expo/vector-icons';
import { useAuth }    from '../src/context/AuthContext';
// FIX #1 : import déplacé en haut
import { PhoneInput } from '@/src/components/shared/PhoneInput';

// FIX #2 : FieldInput déclaré avant le composant qui l'utilise
function FieldInput({ style, ...props }: any) {
  return <TextInput style={[ins.fieldInput, style]} placeholderTextColor="#aaa" {...props} />;
}

// ─────────────────────────────────────────────────────────────
export default function InscriptionScreen() {
  const router      = useRouter();
  const { register } = useAuth();

  const [nom,             setNom]             = useState('');
  const [email,           setEmail]           = useState('');
  const [telephone,       setTelephone]       = useState('');
  const [password,        setPassword]        = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd,         setShowPwd]         = useState(false);
  const [showConfirm,     setShowConfirm]     = useState(false);
  const [loading,         setLoading]         = useState(false);

  const handleRegister = async () => {
    if (!nom.trim()) {
      Alert.alert('Erreur', 'Le nom est requis');
      return;
    }
    if (!email.trim()) {
      Alert.alert('Erreur', "L'email est requis");
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      Alert.alert('Erreur', 'Adresse email invalide');
      return;
    }
    if (!password) {
      Alert.alert('Erreur', 'Le mot de passe est requis');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Erreur', 'Mot de passe : minimum 6 caractères');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas');
      return;
    }

    setLoading(true);
    const result = await register(
      nom.trim(),
      email.trim().toLowerCase(),
      password,
      telephone || undefined,
    );
    setLoading(false);

    if (result.success) {
      Alert.alert(
        '✅ Inscription réussie',
        'Un code de confirmation a été envoyé à votre email.',
        [{ text: 'OK', onPress: () => router.push(`/confirmation?email=${encodeURIComponent(email)}`) }]
      );
    } else {
      Alert.alert('Erreur', result.error || "Erreur lors de l'inscription");
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={ins.container}
        keyboardShouldPersistTaps="handled"
      >

        {/* ── Header ── */}
        <TouchableOpacity onPress={() => router.back()} style={ins.back}>
          <Ionicons name="arrow-back" size={24} color="#27ae60" />
        </TouchableOpacity>

        <View style={ins.logoWrap}>
          <View style={ins.logoCircle}>
            <Ionicons name="medical" size={36} color="#fff" />
          </View>
        </View>

        <Text style={ins.title}>Inscription</Text>
        <Text style={ins.subtitle}>Créez votre compte propriétaire</Text>

        {/* ── Nom ── */}
        <Text style={ins.label}>Nom complet *</Text>
        <View style={ins.inputWrap}>
          <Ionicons name="person-outline" size={18} color="#aaa" />
          <FieldInput
            placeholder="Ex: Jean Dupont"
            value={nom}
            onChangeText={setNom}
            autoCapitalize="words"
          />
        </View>

        {/* ── Email ── */}
        <Text style={ins.label}>Email *</Text>
        <View style={ins.inputWrap}>
          <Ionicons name="mail-outline" size={18} color="#aaa" />
          <FieldInput
            placeholder="email@exemple.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        {/* ── Téléphone ── */}
        <PhoneInput
          label="Téléphone"
          value={telephone}
          onChange={setTelephone}
          defaultCountry="MG"
        />

        {/* ── Mot de passe ── */}
        <Text style={ins.label}>Mot de passe * (min 6 caractères)</Text>
        <View style={ins.inputWrap}>
          <Ionicons name="lock-closed-outline" size={18} color="#aaa" />
          <FieldInput
            placeholder="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPwd}
            style={{ flex: 1 }}
          />
          <TouchableOpacity onPress={() => setShowPwd(v => !v)}>
            <Ionicons name={showPwd ? 'eye-off' : 'eye'} size={18} color="#aaa" />
          </TouchableOpacity>
        </View>

        {/* ── Confirmer ── */}
        <Text style={ins.label}>Confirmer le mot de passe *</Text>
        <View style={ins.inputWrap}>
          <Ionicons name="lock-closed-outline" size={18} color="#aaa" />
          <FieldInput
            placeholder="Confirmer"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirm}
            style={{ flex: 1 }}
          />
          <TouchableOpacity onPress={() => setShowConfirm(v => !v)}>
            <Ionicons name={showConfirm ? 'eye-off' : 'eye'} size={18} color="#aaa" />
          </TouchableOpacity>
        </View>

        {/* Indicateur correspondance */}
        {confirmPassword.length > 0 && (
          <View style={[ins.matchRow, { opacity: 1 }]}>
            <Ionicons
              name={confirmPassword === password ? 'checkmark-circle' : 'close-circle'}
              size={14}
              color={confirmPassword === password ? '#27ae60' : '#e74c3c'}
            />
            <Text style={{ fontSize: 12, color: confirmPassword === password ? '#27ae60' : '#e74c3c', marginLeft: 4 }}>
              {confirmPassword === password ? 'Les mots de passe correspondent' : 'Ne correspondent pas'}
            </Text>
          </View>
        )}

        {/* ── Bouton ── */}
        <TouchableOpacity style={ins.btn} onPress={handleRegister} disabled={loading}>
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={ins.btnText}>S'inscrire</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push('/login')}
          style={ins.linkWrap}
        >
          <Text style={ins.link}>
            Déjà un compte ?{' '}
            <Text style={{ fontWeight: '700' }}>Se connecter</Text>
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const ins = StyleSheet.create({
  container:  { flexGrow: 1, backgroundColor: '#fff', padding: 24, paddingTop: 60 },
  back:       { position: 'absolute', top: 52, left: 20, zIndex: 10, padding: 6 },
  logoWrap:   { alignItems: 'center', marginBottom: 16 },
  logoCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center' },
  title:      { fontSize: 26, fontWeight: 'bold', color: '#2c3e50', textAlign: 'center', marginBottom: 6 },
  subtitle:   { fontSize: 14, color: '#7f8c8d', textAlign: 'center', marginBottom: 24 },
  label:      { fontSize: 13, fontWeight: '600', color: '#2c3e50', marginBottom: 6, marginTop: 4 },
  inputWrap:  { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: '#ddd', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#fff', marginBottom: 12 },
  fieldInput: { flex: 1, fontSize: 15, color: '#2c3e50' },
  matchRow:   { flexDirection: 'row', alignItems: 'center', marginTop: -6, marginBottom: 8 },
  btn:        { backgroundColor: '#27ae60', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 12 },
  btnText:    { color: '#fff', fontSize: 16, fontWeight: '700' },
  linkWrap:   { marginTop: 16, alignItems: 'center' },
  link:       { color: '#7f8c8d', fontSize: 14 },
});