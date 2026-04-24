// app/index.tsx
import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';

export default function Index() {
  const { user, isLoading } = useAuth();

  if (isLoading) return null; // ou un spinner

  if (user) {
    // Déjà connecté → aller dans l’app
    return <Redirect href="/(app)/dashboard" />;
  } else {
    // Non connecté → voir la présentation
    return <Redirect href="/presentation" />;
  }
}