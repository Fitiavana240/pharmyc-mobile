
// ─────────────────────────────────────────────
// src/components/shared/SearchBar.tsx
// ─────────────────────────────────────────────
import React from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
 
interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onClear?: () => void;
}
 
export function SearchBar({ value, onChangeText, placeholder = 'Rechercher...', onClear }: SearchBarProps) {
  return (
    <View style={styles.container}>
      <Ionicons name="search" size={18} color="#7f8c8d" style={styles.icon} />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#bdc3c7"
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={onClear || (() => onChangeText(''))}>
          <Ionicons name="close-circle" size={18} color="#7f8c8d" />
        </TouchableOpacity>
      )}
    </View>
  );
}
 
const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#f5f7fa', borderRadius: 10,
    paddingHorizontal: 12, marginHorizontal: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#dde2e8',
  },
  icon: { marginRight: 8 },
  input: { flex: 1, paddingVertical: 10, fontSize: 15, color: '#2c3e50' },
});