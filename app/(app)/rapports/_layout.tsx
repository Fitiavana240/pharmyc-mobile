// app/(app)/rapports/_layout.tsx
import { Stack, useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function RapportsLayout() {
  const router = useRouter();

  const history = useNavigationHistory();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#fff' },
        headerTintColor: COLORS.secondary,
        headerTitleStyle: { fontWeight: '600' },
        headerLeft: () => (
          <TouchableOpacity onPress={() => history.replace('/(app)/dashboard')} style={{ marginLeft: 10 }}>
            <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
          </TouchableOpacity>
        ),
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Rapports' }} />
      <Stack.Screen name="ca" options={{ title: 'Chiffre d’affaires' }} />
      <Stack.Screen name="clients-top" options={{ title: 'Top clients' }} />
      <Stack.Screen name="cloture" options={{ title: 'Clôture' }} />
      <Stack.Screen name="mouvements" options={{ title: 'Mouvements stock' }} />
      <Stack.Screen name="produits-top" options={{ title: 'Top produits' }} />
      <Stack.Screen name="stocks" options={{ title: 'Valeur du stock' }} />
    </Stack>
  );
}