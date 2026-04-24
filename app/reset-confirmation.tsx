import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import api from '../src/services/api';
import { COLORS } from '../src/constants/colors';
 
export default function ResetConfirmationScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const [mdp, setMdp] = useState('');
  const [mdpConfirm, setMdpConfirm] = useState('');
  const [showMdp, setShowMdp] = useState(false);
  const [loading, setLoading] = useState(false);
 
  const handleConfirm = async () => {
    if (!code || code.length < 6) {
      Alert.alert('Erreur', 'Saisissez le code à 6 chiffres');
      return;
    }
    if (mdp.length < 6) {
      Alert.alert('Erreur', 'Le mot de passe doit contenir au moins 6 caractères');
      return;
    }
    if (mdp !== mdpConfirm) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas');
      return;
    }
    setLoading(true);
    try {
      await api.post('/utilisateurs/reset-password-confirm', {
        email,
        code,
        nouveau_mot_de_passe: mdp,
      });
      Alert.alert(
        'Succès !',
        'Votre mot de passe a été réinitialisé. Vous pouvez vous connecter.',
        [{ text: 'Se connecter', onPress: () => router.replace('/login') }]
      );
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Code incorrect ou expiré');
    } finally {
      setLoading(false);
    }
  };
 
  return (
    <View style={rc.container}>
      <TouchableOpacity onPress={() => router.back()} style={rc.back}>
        <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
      </TouchableOpacity>
 
      <View style={rc.iconWrap}>
        <Ionicons name="shield-checkmark-outline" size={64} color={COLORS.primary} />
      </View>
 
      <Text style={rc.title}>Nouveau mot de passe</Text>
      <Text style={rc.subtitle}>
        Code envoyé à <Text style={{ fontWeight: '700', color: COLORS.primary }}>{email}</Text>
      </Text>
 
      {/* Code */}
      <Text style={rc.label}>Code reçu par email</Text>
      <TextInput
        style={rc.codeInput}
        placeholder="● ● ● ● ● ●"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
        textAlign="center"
      />
 
      {/* Nouveau mot de passe */}
      <Text style={rc.label}>Nouveau mot de passe</Text>
      <View style={rc.mdpWrap}>
        <TextInput
          style={rc.mdpInput}
          placeholder="Au moins 6 caractères"
          value={mdp}
          onChangeText={setMdp}
          secureTextEntry={!showMdp}
        />
        <TouchableOpacity onPress={() => setShowMdp(v => !v)} style={rc.eye}>
          <Ionicons name={showMdp ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.gray} />
        </TouchableOpacity>
      </View>
 
      <Text style={rc.label}>Confirmer le mot de passe</Text>
      <TextInput
        style={rc.input}
        placeholder="Répétez le mot de passe"
        value={mdpConfirm}
        onChangeText={setMdpConfirm}
        secureTextEntry={!showMdp}
      />
 
      {/* Force du mot de passe */}
      {mdp.length > 0 && (
        <View style={rc.forceRow}>
          {[1, 2, 3, 4].map(i => (
            <View
              key={i}
              style={[
                rc.forceBar,
                {
                  backgroundColor:
                    mdp.length >= i * 3
                      ? i <= 1 ? COLORS.danger
                      : i === 2 ? COLORS.warning
                      : COLORS.primary
                      : COLORS.grayLight,
                },
              ]}
            />
          ))}
          <Text style={rc.forceLabel}>
            {mdp.length < 4 ? 'Faible' : mdp.length < 8 ? 'Moyen' : 'Fort'}
          </Text>
        </View>
      )}
 
      <TouchableOpacity style={rc.btn} onPress={handleConfirm} disabled={loading}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={rc.btnText}>Réinitialiser le mot de passe</Text>
        }
      </TouchableOpacity>
    </View>
  );
}
 
const rc = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 24, justifyContent: 'center' },
  back: { position: 'absolute', top: 50, left: 20 },
  iconWrap: { alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 24, fontWeight: 'bold', color: COLORS.secondary, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: COLORS.gray, textAlign: 'center', marginBottom: 24 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.gray, marginBottom: 6, marginTop: 12 },
  codeInput: {
    borderWidth: 2, borderColor: COLORS.primary, borderRadius: 12,
    padding: 14, fontSize: 28, letterSpacing: 14, fontWeight: 'bold',
    color: COLORS.secondary, marginBottom: 4,
  },
  mdpWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, marginBottom: 4 },
  mdpInput: { flex: 1, padding: 13, fontSize: 15, color: COLORS.secondary },
  eye: { padding: 12 },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 10,
    padding: 13, fontSize: 15, color: COLORS.secondary, marginBottom: 4,
  },
  forceRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 16, marginTop: 6 },
  forceBar: { flex: 1, height: 4, borderRadius: 2 },
  forceLabel: { fontSize: 11, color: COLORS.gray, marginLeft: 4 },
  btn: {
    backgroundColor: COLORS.primary, borderRadius: 12,
    padding: 16, alignItems: 'center', marginTop: 8,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
 