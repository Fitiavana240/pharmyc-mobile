import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import api from '../src/services/api';
import { COLORS } from '../src/constants/colors';
 
export default function MotDePasseOublieScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [envoye, setEnvoye] = useState(false);
 


  const handleSend = async () => {
    if (!email.trim()) {
      Alert.alert('Erreur', 'Saisissez votre adresse email');
      return;
    }
    setLoading(true);
    try {
      await api.post('/utilisateurs/reset-password-request', { email: email.trim() });
      setEnvoye(true);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la demande');
    } finally {
      setLoading(false);
    }
  };
 
  return (
    <View style={mdp.container}>
      <TouchableOpacity onPress={() => router.back()} style={mdp.back}>
        <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
      </TouchableOpacity>
 
      <View style={mdp.iconWrap}>
        <Ionicons name="lock-open-outline" size={64} color={COLORS.primary} />
      </View>
 
      <Text style={mdp.title}>Mot de passe oublié</Text>
 
      {!envoye ? (
        <>
          <Text style={mdp.subtitle}>
            Saisissez votre email. Si un compte existe, vous recevrez un code à 6 chiffres.
          </Text>
          <TextInput
            style={mdp.input}
            placeholder="votre@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoFocus
          />
          <TouchableOpacity style={mdp.btn} onPress={handleSend} disabled={loading}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={mdp.btnText}>Envoyer le code</Text>
            }
          </TouchableOpacity>
        </>
      ) : (
        <>
          <View style={mdp.successCard}>
            <Ionicons name="mail-unread-outline" size={36} color={COLORS.primary} />
            <Text style={mdp.successText}>
              Si <Text style={{ fontWeight: '700' }}>{email}</Text> est enregistré,
              un code vient d'être envoyé.
            </Text>
          </View>
          <TouchableOpacity
            style={mdp.btn}
            onPress={() =>
              router.push(`/reset-confirmation?email=${encodeURIComponent(email)}` as any)
            }
          >
            <Text style={mdp.btnText}>Saisir le code reçu →</Text>
          </TouchableOpacity>
          <TouchableOpacity style={mdp.resend} onPress={() => setEnvoye(false)}>
            <Text style={mdp.resendText}>Changer l'email</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}
 
const mdp = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 24, justifyContent: 'center' },
  back: { position: 'absolute', top: 50, left: 20 },
  iconWrap: { alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 26, fontWeight: 'bold', color: COLORS.secondary, textAlign: 'center', marginBottom: 10 },
  subtitle: { fontSize: 15, color: COLORS.gray, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 10,
    padding: 14, fontSize: 16, marginBottom: 16, color: COLORS.secondary,
  },
  btn: {
    backgroundColor: COLORS.primary, borderRadius: 12,
    padding: 16, alignItems: 'center', marginBottom: 12,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  successCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: COLORS.primaryLight, borderRadius: 12,
    padding: 16, marginBottom: 20,
  },
  successText: { flex: 1, fontSize: 14, color: COLORS.secondary, lineHeight: 20 },
  resend: { alignItems: 'center', padding: 10 },
  resendText: { color: COLORS.gray, fontSize: 14 },
});