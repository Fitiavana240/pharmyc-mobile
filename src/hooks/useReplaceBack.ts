// hooks/useReplaceBack.ts
import { useEffect } from 'react';
import { BackHandler } from 'react-native';
import { useRouter } from 'expo-router';

export function useReplaceBack(targetRoute: string) {
  const router = useRouter();
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace(targetRoute as any);
      return true;
    });
    return () => backHandler.remove();
  }, [router, targetRoute]);
}