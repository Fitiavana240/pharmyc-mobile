
// ─────────────────────────────────────────────
// src/components/shared/EmptyState.tsx
// ─────────────────────────────────────────────
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
 
interface EmptyStateProps {
  icon?: string;
  title: string;
  subtitle?: string;
}
 
export function EmptyState({ icon = 'search-outline', title, subtitle }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <Ionicons name={icon as any} size={60} color="#dde2e8" />
      <Text style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}
 
const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  title: { fontSize: 18, fontWeight: '600', color: '#7f8c8d', marginTop: 16, textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#bdc3c7', marginTop: 8, textAlign: 'center' },
});
 