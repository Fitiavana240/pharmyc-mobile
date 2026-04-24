//src/components/shared/DeviseSelector.tsx — Pharmy-C v4.3
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal,
  FlatList, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { DEVISES } from '@/src/context/DeviseContext';
 
const DRAPEAUX: Record<string, string> = {
  MGA: '🇲🇬', USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧',
  CHF: '🇨🇭', CAD: '🇨🇦', ZAR: '🇿🇦', KES: '🇰🇪',
  XOF: '🌍', XAF: '🌍',
};
 
interface DeviseSelectorProps {
  value:    string;
  onChange: (code: string) => void;
  label?:   string;
  required?: boolean;
}
 
export function DeviseSelector({ value, onChange, label = 'Devise', required }: DeviseSelectorProps) {
  const [modal, setModal] = useState(false);
  const selected = DEVISES.find(d => d.code === value) || DEVISES[0];
 
  return (
    <View style={ds.container}>
      {label && (
        <Text style={ds.label}>
          {label}{required && <Text style={{ color: COLORS.danger }}> *</Text>}
        </Text>
      )}
 
      <TouchableOpacity style={ds.btn} onPress={() => setModal(true)} activeOpacity={0.8}>
        <Text style={ds.flag}>{DRAPEAUX[selected.code] || '💱'}</Text>
        <View style={ds.btnInfo}>
          <Text style={ds.btnCode}>{selected.code}</Text>
          <Text style={ds.btnNom}>{selected.nom}</Text>
        </View>
        <View style={ds.symboleBox}>
          <Text style={ds.symbole}>{selected.symbole}</Text>
        </View>
        <Ionicons name="chevron-down" size={16} color={COLORS.gray} />
      </TouchableOpacity>
 
      <Modal visible={modal} animationType="slide" transparent>
        <View style={ds.overlay}>
          <View style={ds.modalBox}>
            <View style={ds.modalHeader}>
              <Text style={ds.modalTitle}>Choisir la devise</Text>
              <TouchableOpacity onPress={() => setModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>
            <Text style={ds.modalSub}>
              Tous les montants seront affichés dans cette devise
            </Text>
            <FlatList
              data={DEVISES}
              keyExtractor={item => item.code}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isSelected = item.code === value;
                return (
                  <TouchableOpacity
                    style={[ds.item, isSelected && ds.itemActive]}
                    onPress={() => { onChange(item.code); setModal(false); }}
                  >
                    <Text style={ds.itemFlag}>{DRAPEAUX[item.code] || '💱'}</Text>
                    <View style={ds.itemInfo}>
                      <View style={ds.itemRow}>
                        <Text style={[ds.itemCode, isSelected && { color: COLORS.primary, fontWeight: '700' }]}>
                          {item.code}
                        </Text>
                        <View style={[ds.itemSymboleBox, isSelected && { backgroundColor: COLORS.primary }]}>
                          <Text style={[ds.itemSymbole, isSelected && { color: '#fff' }]}>{item.symbole}</Text>
                        </View>
                      </View>
                      <Text style={ds.itemNom}>{item.nom}</Text>
                    </View>
                    {isSelected && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
 
const ds = StyleSheet.create({
  container:   { marginBottom: 14 },
  label:       { fontSize: 13, fontWeight: '600', color: '#2c3e50', marginBottom: 6 },
  btn:         { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: '#ddd', borderRadius: 10, padding: 12, backgroundColor: '#fff' },
  flag:        { fontSize: 24 },
  btnInfo:     { flex: 1 },
  btnCode:     { fontSize: 15, fontWeight: '700', color: '#2c3e50' },
  btnNom:      { fontSize: 11, color: '#7f8c8d', marginTop: 1 },
  symboleBox:  { backgroundColor: '#e8f8f2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  symbole:     { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  overlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalBox:    { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '75%', paddingBottom: Platform.OS === 'ios' ? 30 : 10 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalTitle:  { fontSize: 17, fontWeight: '700', color: '#2c3e50' },
  modalSub:    { fontSize: 12, color: '#7f8c8d', marginHorizontal: 20, marginBottom: 8, marginTop: 6 },
  item:        { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
  itemActive:  { backgroundColor: '#e8f8f2' },
  itemFlag:    { fontSize: 26 },
  itemInfo:    { flex: 1 },
  itemRow:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemCode:    { fontSize: 15, fontWeight: '600', color: '#2c3e50' },
  itemSymboleBox: { backgroundColor: '#eee', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  itemSymbole: { fontSize: 12, fontWeight: '700', color: '#7f8c8d' },
  itemNom:     { fontSize: 12, color: '#7f8c8d', marginTop: 2 },
});