import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { usePrinter, PrinterConfig } from '../../../src/context/PrinterContext';
import { COLORS } from '../../../src/constants/colors';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

export default function ImprimanteConfigScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { config, setConfig, isConfigured } = usePrinter();

  const [type, setType] = useState<'bluetooth' | 'wifi' | null>(config.type);
  const [address, setAddress] = useState(config.address || '');
  const [port, setPort] = useState(config.port?.toString() || '9100');
  const [paperWidth, setPaperWidth] = useState<58 | 80>(config.paperWidth);

  const handleSave = () => {
    if (!type) {
      Alert.alert('Erreur', 'Veuillez sélectionner un type de connexion.');
      return;
    }
    if (!address.trim()) {
      Alert.alert('Erreur', type === 'bluetooth' ? 'Adresse MAC requise' : 'Adresse IP requise');
      return;
    }
    const newConfig: PrinterConfig = {
      type,
      address: address.trim(),
      port: type === 'wifi' ? parseInt(port, 10) : undefined,
      paperWidth,
    };
    setConfig(newConfig);
    Alert.alert('✅ Configurée', 'Imprimante enregistrée.', [{ text: 'OK', onPress: () => history.goBack() }]);
  };

  const handleTest = () => {
    Alert.alert('Test', 'Connectez une vraie imprimante pour tester (mode simulation actif).');
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Configuration de l’imprimante ticket</Text>
        <Text style={styles.subtitle}>Bluetooth ou WiFi (ESC/POS)</Text>

        <Text style={styles.label}>Type de connexion</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.typeBtn, type === 'bluetooth' && styles.typeActive]}
            onPress={() => setType('bluetooth')}
          >
            <Ionicons name="bluetooth" size={20} color={type === 'bluetooth' ? '#fff' : COLORS.gray} />
            <Text style={[styles.typeText, type === 'bluetooth' && { color: '#fff' }]}>Bluetooth</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typeBtn, type === 'wifi' && styles.typeActive]}
            onPress={() => setType('wifi')}
          >
            <Ionicons name="wifi" size={20} color={type === 'wifi' ? '#fff' : COLORS.gray} />
            <Text style={[styles.typeText, type === 'wifi' && { color: '#fff' }]}>WiFi</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>{type === 'bluetooth' ? 'Adresse MAC' : 'Adresse IP'}</Text>
        <TextInput
          style={styles.input}
          placeholder={type === 'bluetooth' ? 'XX:XX:XX:XX:XX:XX' : '192.168.1.100'}
          value={address}
          onChangeText={setAddress}
          autoCapitalize="none"
        />

        {type === 'wifi' && (
          <>
            <Text style={styles.label}>Port (défaut 9100)</Text>
            <TextInput
              style={styles.input}
              placeholder="9100"
              value={port}
              onChangeText={setPort}
              keyboardType="numeric"
            />
          </>
        )}

        <Text style={styles.label}>Largeur du papier</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.widthBtn, paperWidth === 58 && styles.widthActive]}
            onPress={() => setPaperWidth(58)}
          >
            <Text style={paperWidth === 58 ? { color: '#fff' } : {}}>58 mm</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.widthBtn, paperWidth === 80 && styles.widthActive]}
            onPress={() => setPaperWidth(80)}
          >
            <Text style={paperWidth === 80 ? { color: '#fff' } : {}}>80 mm</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.testBtn} onPress={handleTest}>
          <Text style={styles.testText}>Tester la connexion</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveText}>Enregistrer</Text>
        </TouchableOpacity>

        {isConfigured && (
          <View style={styles.status}>
            <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
            <Text style={styles.statusText}>Imprimante configurée</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  card: { backgroundColor: '#fff', margin: 16, padding: 20, borderRadius: 16 },
  title: { fontSize: 20, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 4 },
  subtitle: { fontSize: 13, color: COLORS.gray, marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.secondary, marginTop: 16, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 12 },
  typeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border },
  typeActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  typeText: { fontSize: 14, fontWeight: '500', color: COLORS.gray },
  widthBtn: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  widthActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, fontSize: 15 },
  testBtn: { marginTop: 24, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.primary, alignItems: 'center' },
  testText: { color: COLORS.primary, fontWeight: '600' },
  saveBtn: { marginTop: 12, backgroundColor: COLORS.primary, padding: 14, borderRadius: 10, alignItems: 'center' },
  saveText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16 },
  statusText: { color: COLORS.primary, fontSize: 13 },
});