// app/_layout.tsx
import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DeviseProvider } from '../src/context/DeviseContext';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationHistoryProvider } from '../src/context/NavigationHistoryContext';
import { setRouter } from '../src/navigation/RootNavigation';

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    setRouter(router);
  }, [router]);

  return (
    <DeviseProvider>
      <AuthProvider>
        <NavigationHistoryProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="presentation" />
            <Stack.Screen name="login" />
            <Stack.Screen name="inscription" />
            <Stack.Screen name="confirmation" />
            <Stack.Screen name="creer-pharmacie" />
            <Stack.Screen name="mot-de-passe-oublie" />
            <Stack.Screen name="reset-confirmation" />
            <Stack.Screen name="(app)" options={{ headerShown: false }} />
          </Stack>
        </NavigationHistoryProvider>
      </AuthProvider>
    </DeviseProvider>
  );
}