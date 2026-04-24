import { router } from 'expo-router';

export function safeBack(fallbackRoute: string = '/(app)/dashboard') {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallbackRoute as any);
  }
}