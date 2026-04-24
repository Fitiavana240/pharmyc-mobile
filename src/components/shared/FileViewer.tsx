import React, { useState, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Image, ActivityIndicator, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { COLORS } from '../../constants/colors';

const { width, height } = Dimensions.get('window');

interface FileViewerProps {
  uri: string;
  type: 'image' | 'pdf';
  visible: boolean;
  onClose: () => void;
}

export function FileViewer({ uri, type, visible, onClose }: FileViewerProps) {
  const [loading, setLoading] = useState(true);

  // Timeout pour forcer la sortie du loading après 10 secondes
  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    const timer = setTimeout(() => {
      if (loading) {
        console.warn('[FileViewer] Timeout: chargement trop long, masquage du spinner');
        setLoading(false);
      }
    }, 10000);
    return () => clearTimeout(timer);
  }, [visible, loading]);

  // Réinitialiser loading quand l'URI change ou que le modal s'ouvre
  useEffect(() => {
    if (visible) setLoading(true);
  }, [uri, visible]);

  const handleLoadStart = () => {
    console.log('[FileViewer] Chargement démarré');
    setLoading(true);
  };

  const handleLoadEnd = () => {
    console.log('[FileViewer] Chargement terminé');
    setLoading(false);
  };

  const handleError = (event: any) => {
    console.error('[FileViewer] Erreur de chargement:', event.nativeEvent);
    setLoading(false);
  };

  // Si l'URI est invalide, on affiche un message d'erreur
  if (!uri) {
    return (
      <Modal visible={visible} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.title} numberOfLines={1}>Fichier invalide</Text>
          </View>
          <View style={styles.content}>
            <Ionicons name="alert-circle-outline" size={48} color={COLORS.danger} />
            <Text style={styles.errorText}>L'URL du fichier est incorrecte.</Text>
            <TouchableOpacity onPress={onClose} style={styles.errorButton}>
              <Text style={styles.errorButtonText}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalContainer}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>
            {type === 'pdf' ? 'Document PDF' : 'Image'}
          </Text>
        </View>
        <View style={styles.content}>
          {loading && (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          )}
          {type === 'image' ? (
            <Image
              source={{ uri }}
              style={styles.image}
              resizeMode="contain"
              onLoadStart={handleLoadStart}
              onLoadEnd={handleLoadEnd}
              onError={handleError}
            />
          ) : (
            <WebView
              source={{ uri }}
              style={styles.webview}
              onLoadStart={handleLoadStart}
              onLoadEnd={handleLoadEnd}
              onError={handleError}
              javaScriptEnabled
              domStorageEnabled
              mixedContentMode="always"
              originWhitelist={['*']}
              startInLoadingState={false} // On gère nous-mêmes le loading
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#1a1a2e',
  },
  closeBtn: { padding: 4 },
  title: { flex: 1, fontSize: 16, fontWeight: '600', color: '#fff', textAlign: 'center', marginHorizontal: 12 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loader: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', zIndex: 1 },
  image: { width, height: height - 100, resizeMode: 'contain' },
  webview: { flex: 1, width, height: height - 100 },
  errorText: { color: '#fff', marginTop: 12, fontSize: 16, textAlign: 'center' },
  errorButton: { marginTop: 20, backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  errorButtonText: { color: '#fff', fontWeight: '600' },
});