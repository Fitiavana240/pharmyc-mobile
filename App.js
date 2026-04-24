// import React from 'react';
// import { NavigationContainer } from '@react-navigation/native';
// import { AuthProvider, useAuth } from './src/context/AuthContext';
// import AuthStack from './src/navigation/AuthStack';
// import AppDrawer from './src/navigation/AppDrawer';
// import { View, ActivityIndicator } from 'react-native';

// function AppContent() {
//   const { user, isLoading } = useAuth();

//   if (isLoading) {
//     return (
//       <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
//         <ActivityIndicator size="large" />
//       </View>
//     );
//   }

//   return (
//     <NavigationContainer>
//       {user ? <AppDrawer /> : <AuthStack />}
//     </NavigationContainer>
//   );
// }

// export default function App() {
//   return (
//     <AuthProvider>
//       <AppContent />
//     </AuthProvider>
//   );
// }


export { default } from 'expo-router/entry';