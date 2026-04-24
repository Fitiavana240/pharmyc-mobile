
// ─────────────────────────────────────────────
// app/confirmation.tsx
// ─────────────────────────────────────────────
import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/context/AuthContext';
 
export default function ConfirmationScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const { confirmEmail, resendCode } = useAuth();
 
  const handleConfirm = async () => {
    if (!code || code.length < 4) {
      Alert.alert('Erreur', 'Veuillez saisir le code de confirmation');
      return;
    }
    setLoading(true);
    const result = await confirmEmail(email, code);
    setLoading(false);
    if (result.success) {
      router.replace('/creer-pharmacie');
    } else {
      Alert.alert('Erreur', result.error || 'Code invalide');
    }
  };
 
  const handleResend = async () => {
    setResending(true);
    const result = await resendCode(email);
    setResending(false);
    if (result.success) {
      Alert.alert('Succès', 'Un nouveau code a été envoyé à ' + email);
    } else {
      Alert.alert('Erreur', result.error);
    }
  };
 
  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="arrow-back" size={24} color="#27ae60" />
      </TouchableOpacity>
 
      <View style={styles.iconContainer}>
        <Ionicons name="mail-outline" size={70} color="#27ae60" />
      </View>
 
      <Text style={styles.title}>Vérification email</Text>
      <Text style={styles.subtitle}>
        Un code a été envoyé à{'\n'}<Text style={styles.email}>{email}</Text>
      </Text>
 
      <TextInput
        style={styles.codeInput}
        placeholder="••••••"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
        textAlign="center"
      />
 
      <TouchableOpacity style={styles.button} onPress={handleConfirm} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Confirmer</Text>
        )}
      </TouchableOpacity>
 
      <TouchableOpacity style={styles.resendBtn} onPress={handleResend} disabled={resending}>
        {resending ? (
          <ActivityIndicator color="#27ae60" size="small" />
        ) : (
          <Text style={styles.resendText}>Renvoyer le code</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}
 
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 24, justifyContent: 'center', alignItems: 'center' },
  backButton: { position: 'absolute', top: 50, left: 20 },
  iconContainer: { marginBottom: 24 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#2c3e50', marginBottom: 10 },
  subtitle: { fontSize: 15, color: '#7f8c8d', textAlign: 'center', lineHeight: 22, marginBottom: 32 },
  email: { color: '#27ae60', fontWeight: '600' },
  codeInput: {
    width: 200, fontSize: 32, letterSpacing: 12, fontWeight: 'bold',
    borderWidth: 2, borderColor: '#27ae60', borderRadius: 12,
    padding: 14, color: '#2c3e50', marginBottom: 24,
  },
  button: {
    backgroundColor: '#27ae60', paddingVertical: 14, paddingHorizontal: 60,
    borderRadius: 30, marginBottom: 16, width: '80%', alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  resendBtn: { padding: 10 },
  resendText: { color: '#27ae60', fontSize: 15 },
});
 