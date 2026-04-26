// app/(app)/subscription-expired.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../src/context/AuthContext';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';


export default function SubscriptionExpiredScreen() {
  const { logout } = useAuth();
  const router     = useRouter();
  const history    = useNavigationHistory();

  // ✅ Récupérer le statut passé par AuthContext lors de la redirection
  const { statut } = useLocalSearchParams<{ statut?: string }>();
  const estSuspendu = statut === 'suspendu';

  const handleLogout = async () => {
    await logout();
    history.replace('/login');
  };

  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Ionicons
          name={estSuspendu ? 'ban-outline' : 'alert-circle-outline'}
          size={80}
          color={COLORS.danger}
        />
      </View>

      <Text style={styles.title}>
        {estSuspendu ? 'Compte suspendu' : 'Abonnement expiré'}
      </Text>

      <Text style={styles.message}>
        {estSuspendu
          ? "Votre compte a été suspendu par l'administrateur. Veuillez contacter le propriétaire de la pharmacie ou le support Pharmy-C."
          : "L'abonnement de votre pharmacie a expiré. Veuillez contacter le propriétaire pour renouveler l'abonnement."}
      </Text>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color="#fff" />
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: COLORS.background,
  },
  iconContainer: { marginBottom: 20 },
  title:   { fontSize: 24, fontWeight: 'bold', color: COLORS.danger, marginBottom: 10 },
  message: { fontSize: 16, textAlign: 'center', color: COLORS.gray, marginBottom: 30, lineHeight: 22 },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  logoutText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});