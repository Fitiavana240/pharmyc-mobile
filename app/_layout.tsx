// app/_layout.tsx — Pharmy-C v4.3 OFFLINE FINAL
import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DeviseProvider } from '../src/context/DeviseContext';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationHistoryProvider } from '../src/context/NavigationHistoryContext';
import { NetworkProvider } from '../src/context/NetworkContext';
import { setRouter } from '../src/navigation/RootNavigation';
import { initLocalDb } from '../src/database/localDb';

// ★ Initialiser SQLite AVANT tout rendu
try {
  initLocalDb();
} catch (err) {
  console.error('[DB] Erreur init SQLite:', err);
}

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    setRouter(router);
  }, [router]);

  return (
    <DeviseProvider>
      <AuthProvider>
        <NavigationHistoryProvider>
          <NetworkProvider>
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
          </NetworkProvider>
        </NavigationHistoryProvider>
      </AuthProvider>
    </DeviseProvider>
  );
}
// import React, { useEffect } from 'react';
// import { Stack, useRouter } from 'expo-router';
// import { StatusBar } from 'expo-status-bar';
// import { DeviseProvider } from '../src/context/DeviseContext';
// import { AuthProvider } from '../src/context/AuthContext';
// import { NavigationHistoryProvider } from '../src/context/NavigationHistoryContext';
// import { setRouter } from '../src/navigation/RootNavigation';

// export default function RootLayout() {
//   const router = useRouter();

  
//   useEffect(() => {
//     setRouter(router);
//   }, [router]);

//   return (
//     <DeviseProvider>
//       <AuthProvider>
//         <NavigationHistoryProvider>
//           <StatusBar style="dark" />
//           <Stack screenOptions={{ headerShown: false }}>
//             <Stack.Screen name="index" />
//             <Stack.Screen name="presentation" />
//             <Stack.Screen name="login" />
//             <Stack.Screen name="inscription" />
//             <Stack.Screen name="confirmation" />
//             <Stack.Screen name="creer-pharmacie" />
//             <Stack.Screen name="mot-de-passe-oublie" />
//             <Stack.Screen name="reset-confirmation" />
//             <Stack.Screen name="(app)" options={{ headerShown: false }} />
//           </Stack>
//         </NavigationHistoryProvider>
//       </AuthProvider>
//     </DeviseProvider>
//   );
// }