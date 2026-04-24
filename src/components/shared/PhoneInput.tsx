import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  Modal, FlatList, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';

// Liste des indicatifs téléphoniques (exemple simplifié)
const COUNTRIES = [
  { code: 'MG', name: 'Madagascar', dial: '+261', flag: '🇲🇬' },
  { code: 'FR', name: 'France',     dial: '+33',  flag: '🇫🇷' },
  { code: 'US', name: 'États-Unis', dial: '+1',   flag: '🇺🇸' },
  // Ajoutez d'autres pays selon vos besoins
];

interface PhoneInputProps {
  label?: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  required?: boolean;
  defaultCountry?: string; // code pays (ex: 'MG')
}

export function PhoneInput({
  label,
  value,
  onChange,
  placeholder = 'Numéro de téléphone',
  required = false,
  defaultCountry = 'MG',
}: PhoneInputProps) {
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState(
    COUNTRIES.find(c => c.code === defaultCountry) || COUNTRIES[0]
  );
  const [localNumber, setLocalNumber] = useState('');

  // Extraire le numéro sans l'indicatif lors du chargement initial
  React.useEffect(() => {
    if (value) {
      if (value.startsWith(selectedCountry.dial)) {
        setLocalNumber(value.slice(selectedCountry.dial.length));
      } else {
        setLocalNumber(value);
      }
    }
  }, []);

  const handleNumberChange = (text: string) => {
    setLocalNumber(text);
    // Reconstruire le numéro complet
    onChange(text ? `${selectedCountry.dial}${text}` : '');
  };

  const selectCountry = (country: typeof COUNTRIES[0]) => {
    setSelectedCountry(country);
    setModalVisible(false);
    // Mettre à jour le numéro complet avec le nouvel indicatif
    onChange(localNumber ? `${country.dial}${localNumber}` : '');
  };

  return (
    <View style={styles.container}>
      {label && (
        <Text style={styles.label}>
          {label}{required && <Text style={styles.required}> *</Text>}
        </Text>
      )}
      <View style={styles.inputRow}>
        <TouchableOpacity style={styles.countryPicker} onPress={() => setModalVisible(true)}>
          <Text style={styles.flag}>{selectedCountry.flag}</Text>
          <Text style={styles.dialCode}>{selectedCountry.dial}</Text>
          <Ionicons name="chevron-down" size={14} color={COLORS.gray} />
        </TouchableOpacity>
        <TextInput
          style={styles.phoneInput}
          placeholder={placeholder}
          value={localNumber}
          onChangeText={handleNumberChange}
          keyboardType="phone-pad"
        />
      </View>

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sélectionner un pays</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={COUNTRIES}
              keyExtractor={item => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.countryItem} onPress={() => selectCountry(item)}>
                  <Text style={styles.flagLarge}>{item.flag}</Text>
                  <View style={styles.countryInfo}>
                    <Text style={styles.countryName}>{item.name}</Text>
                    <Text style={styles.dialCode}>{item.dial}</Text>
                  </View>
                  {item.code === selectedCountry.code && (
                    <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  required: { color: COLORS.danger },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, backgroundColor: '#fff' },
  countryPicker: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 12, borderRightWidth: 1, borderRightColor: COLORS.border },
  flag: { fontSize: 18 },
  dialCode: { fontSize: 14, color: COLORS.secondary },
  phoneInput: { flex: 1, fontSize: 15, color: COLORS.secondary, paddingVertical: 12, paddingRight: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '70%', paddingBottom: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  countryItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 12 },
  flagLarge: { fontSize: 28 },
  countryInfo: { flex: 1 },
  countryName: { fontSize: 16, fontWeight: '500', color: COLORS.secondary },
});