import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  ActivityIndicator, Animated, KeyboardAvoidingView,
  Platform, ScrollView, Vibration,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../src/context/AuthContext';
import { COLORS } from '../src/constants/colors';
import { showSuccess, showError } from '../src/utils/notification';

export default function LoginScreen() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Animations
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AsyncStorage.getItem('last_email').then(saved => {
      if (saved) setEmail(saved);
    });
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, []);

  const shake = () => {
    Vibration.vibrate(200);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8,  duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0,  duration: 60, useNativeDriver: true }),
    ]).start();
  };

  if (user) return null;

  const handleLogin = async () => {
    setError('');

    // Validations locales (pas besoin du backend pour ça)
    if (!email.trim() || !password) {
      setError('Veuillez remplir tous les champs');
      shake();
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Adresse email invalide');
      shake();
      return;
    }

    setLoading(true);
    const result = await login(email.trim().toLowerCase(), password);
    setLoading(false);

    if (result.success) {
      // ✅ Afficher le message de succès venant du backend
      showSuccess(result.message ?? 'Connexion réussie');
      await AsyncStorage.setItem('last_email', email.trim().toLowerCase());
      // La redirection est gérée dans AuthContext
    } else {
      // ✅ Afficher l'erreur venant du backend (via l'intercepteur api.ts)
      showError(result.error ?? 'Email ou mot de passe incorrect');
      shake();
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Bouton retour ── */}
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>

        {/* ── Logo & titre ── */}
        <Animated.View
          style={[s.logoSection, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
        >
          <View style={s.logoCircle}>
            <Ionicons name="medkit" size={42} color="#fff" />
          </View>
          <Text style={s.appName}>Pharmy-C</Text>
          <Text style={s.appTagline}>Gestion de pharmacie intelligente</Text>
        </Animated.View>

        {/* ── Formulaire ── */}
        <Animated.View
          style={[
            s.formCard,
            {
              opacity: fadeAnim,
              transform: [
                { translateY: slideAnim },
                { translateX: shakeAnim },
              ],
            },
          ]}
        >
          <Text style={s.formTitle}>Connexion</Text>

          {/* Email */}
          <View style={s.inputGroup}>
            <View style={s.inputIcon}>
              <Ionicons name="mail-outline" size={20} color={COLORS.gray} />
            </View>
            <TextInput
              style={s.input}
              placeholder="Adresse email"
              placeholderTextColor={COLORS.gray}
              value={email}
              onChangeText={v => { setEmail(v); setError(''); }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />
          </View>

          {/* Mot de passe */}
          <View style={s.inputGroup}>
            <View style={s.inputIcon}>
              <Ionicons name="lock-closed-outline" size={20} color={COLORS.gray} />
            </View>
            <TextInput
              style={[s.input, { flex: 1 }]}
              placeholder="Mot de passe"
              placeholderTextColor={COLORS.gray}
              value={password}
              onChangeText={v => { setPassword(v); setError(''); }}
              secureTextEntry={!showPassword}
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity
              style={s.eyeBtn}
              onPress={() => setShowPassword(v => !v)}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={COLORS.gray}
              />
            </TouchableOpacity>
          </View>

          {/* Message d'erreur inline */}
          {error ? (
            <View style={s.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.danger} />
              <Text style={s.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Mot de passe oublié */}
          <TouchableOpacity
            style={s.forgotBtn}
            onPress={() => router.push('/mot-de-passe-oublie' as any)}
          >
            <Text style={s.forgotText}>Mot de passe oublié ?</Text>
          </TouchableOpacity>

          {/* Bouton connexion */}
          <TouchableOpacity
            style={[s.loginBtn, loading && s.loginBtnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <View style={s.loadingRow}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={s.loginBtnText}>Connexion en cours...</Text>
              </View>
            ) : (
              <Text style={s.loginBtnText}>Se connecter</Text>
            )}
          </TouchableOpacity>
        </Animated.View>

        {/* ── Lien inscription ── */}
        <Animated.View style={[s.footer, { opacity: fadeAnim }]}>
          <Text style={s.footerText}>Pas encore de compte ?</Text>
          <TouchableOpacity onPress={() => router.push('/inscription')}>
            <Text style={s.footerLink}> S'inscrire</Text>
          </TouchableOpacity>
        </Animated.View>

        <Text style={s.version}>Pharmy-C v4.2</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  scroll: {
    flexGrow: 1, backgroundColor: COLORS.background,
    paddingHorizontal: 20, paddingBottom: 40,
  },
  backBtn: { marginTop: 52, marginBottom: 8, alignSelf: 'flex-start', padding: 4 },

  logoSection: { alignItems: 'center', paddingVertical: 28 },
  logoCircle: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 14,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35, shadowRadius: 12, elevation: 10,
  },
  appName:    { fontSize: 28, fontWeight: 'bold', color: COLORS.secondary, letterSpacing: 0.5 },
  appTagline: { fontSize: 13, color: COLORS.gray, marginTop: 4 },

  formCard: {
    backgroundColor: '#fff', borderRadius: 20, padding: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08, shadowRadius: 12, elevation: 4,
    marginBottom: 20,
  },
  formTitle: { fontSize: 20, fontWeight: '700', color: COLORS.secondary, marginBottom: 20 },

  inputGroup: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: COLORS.border,
    borderRadius: 12, marginBottom: 14,
    backgroundColor: COLORS.background,
  },
  inputIcon: {
    width: 46, height: 50, justifyContent: 'center',
    alignItems: 'center', borderRightWidth: 1, borderRightColor: COLORS.border,
  },
  input: {
    flex: 1, height: 50, paddingHorizontal: 14,
    fontSize: 15, color: COLORS.secondary,
  },
  eyeBtn: { paddingHorizontal: 14, height: 50, justifyContent: 'center' },

  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#fdedec', borderRadius: 8,
    padding: 10, marginBottom: 12,
  },
  errorText: { fontSize: 13, color: COLORS.danger, flex: 1 },

  forgotBtn:  { alignSelf: 'flex-end', marginBottom: 18 },
  forgotText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },

  loginBtn: {
    backgroundColor: COLORS.primary, borderRadius: 14,
    height: 52, justifyContent: 'center', alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
  },
  loginBtnDisabled: { opacity: 0.7 },
  loginBtnText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
  loadingRow:   { flexDirection: 'row', alignItems: 'center', gap: 10 },

  footer:     { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  footerText: { fontSize: 14, color: COLORS.gray },
  footerLink: { fontSize: 14, color: COLORS.primary, fontWeight: '700' },
  version:    { textAlign: 'center', fontSize: 11, color: COLORS.grayLight, marginTop: 4 },
});