// src/components/shared/OfflineBanner.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNetwork } from '../../context/NetworkContext';
import { COLORS } from '../../constants/colors';

export function OfflineBanner() {
  const { isOnline, pendingSync, isSyncing, syncNow } = useNetwork();

  if (isOnline && pendingSync === 0 && !isSyncing) return null;

  const message = !isOnline
    ? `Hors ligne${pendingSync > 0 ? ` · ${pendingSync} en attente` : ''}`
    : isSyncing
      ? 'Synchronisation...'
      : `${pendingSync} action(s) à synchroniser`;

  return (
    <View style={[s.banner, !isOnline ? s.offline : isSyncing ? s.syncing : s.pending]}>
      {isSyncing
        ? <ActivityIndicator size="small" color="#fff" />
        : <Ionicons name={isOnline ? 'cloud-upload-outline' : 'cloud-offline-outline'} size={16} color="#fff" />
      }
      <Text style={s.text}>{message}</Text>
      {isOnline && !isSyncing && pendingSync > 0 && (
        <TouchableOpacity onPress={syncNow} style={s.btn}>
          <Text style={s.btnText}>Sync</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  banner:  { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  offline: { backgroundColor: '#e74c3c' },
  syncing: { backgroundColor: '#2980b9' },
  pending: { backgroundColor: '#e67e22' },
  text:    { flex: 1, color: '#fff', fontSize: 12, fontWeight: '500' },
  btn:     { backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});