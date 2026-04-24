import { useEffect, useCallback } from 'react';
import { BackHandler } from 'react-native';
import { useRouter } from 'expo-router';

export function useBackNavigation(targetRoute?: string) {
  const router = useRouter();

  const goBack = useCallback(() => {
    if (targetRoute) {
      // Pour les détails/formulaires : retour forcé vers la liste parente
      router.replace(targetRoute as any);
    } else {
      // Pour les listes : retour normal dans l’historique
      try {
        router.back();
      } catch (error) {
        // Si plus d’historique, va au dashboard
        router.replace('/(app)/dashboard');
      }
    }
  }, [targetRoute, router]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [goBack]);

  return { goBack };
}