// app/creer-pharmacie.tsx — Pharmy-C v5.2
import React, { useState, memo } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, TouchableOpacity,
  ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../src/context/AuthContext';
import { DeviseSelector } from '../src/components/shared/DeviseSelector';
import { useDevise } from '../src/context/DeviseContext';
import { PhoneInput } from '@/src/components/shared/PhoneInput';
import { COLORS } from '../src/constants/colors';
import api from '../src/services/api';

// Composant Field (memoized)
const Field = memo(({
  label, value, onChangeText, placeholder,
  secureTextEntry, keyboardType, multiline, required,
  rightIcon,
}: any) => (
  <View style={cp.field}>
    <Text style={cp.label}>
      {label}
      {required && <Text style={{ color: COLORS.danger }}> *</Text>}
    </Text>
    <View style={[cp.inputWrap, multiline && { height: 80 }]}>
      <TextInput
        style={[cp.input, multiline && { height: 72, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.gray}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
      />
      {rightIcon}
    </View>
  </View>
));

export default function CreerPharmacieScreen() {
  const { createPharmacy, logout } = useAuth();
  const { setDevise } = useDevise();

  // Infos pharmacie
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [nif, setNif] = useState('');
  const [stat, setStat] = useState('');
  const [adresse, setAdresse] = useState('');
  const [telephone, setTelephone] = useState('');
  const [devise, setDeviseLocal] = useState('MGA');

  // Sécurité
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmMdp, setConfirmMdp] = useState('');
  const [showMdp, setShowMdp] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Logo
  const [logoFile, setLogoFile] = useState<{
    uri: string; name: string; type: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [etape, setEtape] = useState(1); // 1 = infos, 2 = sécurité

  // ── Sélection logo (correction warning) ──
  const pickLogo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission requise', 'Autorisez l\'accès à la galerie pour choisir un logo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], // ✅ correction du warning
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const ext = asset.uri.split('.').pop() || 'jpg';
      setLogoFile({
        uri: asset.uri,
        name: `logo.${ext}`,
        type: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      });
    }
  };

  const removeLogo = () => setLogoFile(null);

  // ── Validation étape 1 ──
  const validerEtape1 = () => {
    if (!nom.trim()) { Alert.alert('Erreur', 'Le nom de la pharmacie est requis'); return; }
    if (!email.trim()) { Alert.alert('Erreur', 'L\'email est requis'); return; }
    if (!/\S+@\S+\.\S+/.test(email)) { Alert.alert('Erreur', 'Email invalide'); return; }
    setEtape(2);
  };

  // ── Création pharmacie ──
  const handleCreate = async () => {
    if (!motDePasse) { Alert.alert('Erreur', 'Le mot de passe est requis'); return; }
    if (motDePasse.length < 6) { Alert.alert('Erreur', 'Mot de passe : minimum 6 caractères'); return; }
    if (motDePasse !== confirmMdp) { Alert.alert('Erreur', 'Les mots de passe ne correspondent pas'); return; }

    setLoading(true);
    try {
      const result = await createPharmacy({
        nom: nom.trim(),
        email: email.trim().toLowerCase(),
        mot_de_passe: motDePasse,
        nif: nif.trim() || undefined,
        stat: stat.trim() || undefined,
        adresse: adresse.trim() || undefined,
        telephone: telephone || undefined,
        devise,
      });

      if (!result.success) {
        Alert.alert('Erreur', result.error || 'Erreur lors de la création');
        return;
      }

      // Upload logo si sélectionné
      if (logoFile && result.pharmacie?.id) {
        try {
          const formData = new FormData();
          formData.append('file', {
            uri: logoFile.uri,
            name: logoFile.name,
            type: logoFile.type,
          } as any);
          await api.post(
            `/pharmacies/${result.pharmacie.id}/logo-creation`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } },
          );
        } catch {
          // Logo optionnel — on continue
        }
      }

      // Déconnexion pour forcer la reconnexion avec le bon pharmacie_id
      await logout();

      // Redirection vers l'écran de connexion
      Alert.alert(
        '✅ Pharmacie créée !',
        'Votre période d\'essai de 30 jours commence.\n\nVeuillez vous connecter avec vos identifiants.',
        [{ text: 'Se connecter', onPress: () => router.replace('/login') }],
      );
    } finally {
      setLoading(false);
    }
  };

  // ── Rendu étape 1 ──
  const renderEtape1 = () => (
    <>
      {/* Logo picker */}
      <View style={cp.logoSection}>
        <Text style={cp.sectionTitle}>Logo de la pharmacie</Text>
        <TouchableOpacity style={cp.logoPicker} onPress={pickLogo} activeOpacity={0.8}>
          {logoFile ? (
            <View style={cp.logoPreviewWrap}>
              <Image source={{ uri: logoFile.uri }} style={cp.logoPreview} />
              <TouchableOpacity style={cp.logoRemove} onPress={removeLogo}>
                <Ionicons name="close-circle" size={22} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={cp.logoPlaceholder}>
              <View style={cp.logoIconCircle}>
                <Ionicons name="camera" size={28} color={COLORS.primary} />
              </View>
              <Text style={cp.logoPickerText}>Ajouter un logo</Text>
              <Text style={cp.logoPickerSub}>PNG, JPG, WebP — optionnel</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Infos générales */}
      <Text style={cp.sectionTitle}>Informations générales</Text>

      <Field
        label="Nom de la pharmacie" required
        value={nom} onChangeText={setNom}
        placeholder="Ex: Pharmacie Centrale"
      />
      <Field
        label="Email" required
        value={email} onChangeText={setEmail}
        placeholder="contact@pharmacie.mg"
        keyboardType="email-address"
      />
      <Field
        label="Adresse"
        value={adresse} onChangeText={setAdresse}
        placeholder="Rue, ville, quartier..."
        multiline
      />

      <View style={cp.row}>
        <View style={{ flex: 1 }}>
          <Field
            label="NIF"
            value={nif} onChangeText={setNif}
            placeholder="N° fiscal"
          />
        </View>
        <View style={{ width: 12 }} />
        <View style={{ flex: 1 }}>
          <Field
            label="STAT"
            value={stat} onChangeText={setStat}
            placeholder="N° statistique"
          />
        </View>
      </View>

      <PhoneInput
        label="Téléphone"
        value={telephone}
        onChange={setTelephone}
        defaultCountry="MG"
      />

      {/* Devise */}
      <Text style={cp.sectionTitle}>Devise</Text>
      <DeviseSelector
        label="Devise utilisée"
        value={devise}
        onChange={setDeviseLocal}
        required
      />
      <View style={cp.deviseInfo}>
        <Ionicons name="information-circle-outline" size={15} color={COLORS.primary} />
        <Text style={cp.deviseInfoText}>
          Tous les prix seront affichés en {devise}
        </Text>
      </View>

      <TouchableOpacity style={cp.btnPrimary} onPress={validerEtape1} activeOpacity={0.85}>
        <Text style={cp.btnText}>Suivant</Text>
        <Ionicons name="arrow-forward" size={18} color="#fff" />
      </TouchableOpacity>
    </>
  );

  // ── Rendu étape 2 ──
  const renderEtape2 = () => (
    <>
      <TouchableOpacity style={cp.retourBtn} onPress={() => setEtape(1)}>
        <Ionicons name="arrow-back" size={18} color={COLORS.primary} />
        <Text style={cp.retourText}>Retour aux informations</Text>
      </TouchableOpacity>

      <Text style={cp.sectionTitle}>Sécurité</Text>

      {/* Récap pharmacie */}
      <View style={cp.recapCard}>
        {logoFile && (
          <Image source={{ uri: logoFile.uri }} style={cp.recapLogo} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={cp.recapNom}>{nom}</Text>
          <Text style={cp.recapEmail}>{email}</Text>
          {telephone ? <Text style={cp.recapDetail}>{telephone}</Text> : null}
          <View style={cp.devisePill}>
            <Text style={cp.devisePillText}>{devise}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => setEtape(1)}>
          <Ionicons name="pencil-outline" size={18} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <Text style={cp.fieldHint}>
        Ce mot de passe sécurise le compte de votre pharmacie.
      </Text>

      {/* Mot de passe */}
      <View style={cp.field}>
        <Text style={cp.label}>
          Mot de passe <Text style={{ color: COLORS.danger }}>*</Text>
        </Text>
        <View style={cp.inputWrap}>
          <TextInput
            style={cp.input}
            value={motDePasse}
            onChangeText={setMotDePasse}
            placeholder="Minimum 6 caractères"
            placeholderTextColor={COLORS.gray}
            secureTextEntry={!showMdp}
            autoCapitalize="none"
          />
          <TouchableOpacity style={cp.eyeBtn} onPress={() => setShowMdp(v => !v)}>
            <Ionicons name={showMdp ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.gray} />
          </TouchableOpacity>
        </View>
        {/* Indicateur force */}
        {motDePasse.length > 0 && (
          <View style={cp.strengthRow}>
            {[1, 2, 3].map(i => (
              <View key={i} style={[
                cp.strengthBar,
                {
                  backgroundColor:
                    motDePasse.length >= i * 4
                      ? i === 1 ? COLORS.danger
                        : i === 2 ? COLORS.warning
                        : COLORS.primary
                      : COLORS.border,
                },
              ]} />
            ))}
            <Text style={cp.strengthLabel}>
              {motDePasse.length < 4 ? 'Faible'
                : motDePasse.length < 8 ? 'Moyen'
                : 'Fort'}
            </Text>
          </View>
        )}
      </View>

      {/* Confirmation */}
      <View style={cp.field}>
        <Text style={cp.label}>
          Confirmer <Text style={{ color: COLORS.danger }}>*</Text>
        </Text>
        <View style={cp.inputWrap}>
          <TextInput
            style={cp.input}
            value={confirmMdp}
            onChangeText={setConfirmMdp}
            placeholder="Répétez le mot de passe"
            placeholderTextColor={COLORS.gray}
            secureTextEntry={!showConfirm}
            autoCapitalize="none"
          />
          <TouchableOpacity style={cp.eyeBtn} onPress={() => setShowConfirm(v => !v)}>
            <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.gray} />
          </TouchableOpacity>
        </View>
        {confirmMdp.length > 0 && motDePasse !== confirmMdp && (
          <Text style={cp.errorText}>Les mots de passe ne correspondent pas</Text>
        )}
        {confirmMdp.length > 0 && motDePasse === confirmMdp && (
          <Text style={cp.successText}>✓ Les mots de passe correspondent</Text>
        )}
      </View>

      <TouchableOpacity
        style={[cp.btnPrimary, loading && { opacity: 0.7 }]}
        onPress={handleCreate}
        disabled={loading}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Ionicons name="business" size={18} color="#fff" />
            <Text style={cp.btnText}>Créer ma pharmacie</Text>
          </>
        )}
      </TouchableOpacity>

      <Text style={cp.trialNote}>
        🎁 30 jours d'essai gratuit · Aucune carte bancaire requise
      </Text>
    </>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={cp.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header - bouton retour vers login */}
        <TouchableOpacity onPress={() => router.replace('/login')} style={cp.back}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
        </TouchableOpacity>

        <View style={cp.heroWrap}>
          <View style={cp.heroCircle}>
            <Ionicons name="business" size={34} color="#fff" />
          </View>
          <Text style={cp.heroTitle}>Créer votre pharmacie</Text>
          <Text style={cp.heroSub}>Configurez votre espace en quelques minutes</Text>
        </View>

        {/* Indicateur d'étapes */}
        <View style={cp.stepsRow}>
          {[1, 2].map(s => (
            <React.Fragment key={s}>
              <View style={[cp.stepDot, etape >= s && cp.stepDotActive]}>
                {etape > s
                  ? <Ionicons name="checkmark" size={14} color="#fff" />
                  : <Text style={[cp.stepNum, etape >= s && cp.stepNumActive]}>{s}</Text>
                }
              </View>
              {s < 2 && (
                <View style={[cp.stepLine, etape > s && cp.stepLineActive]} />
              )}
            </React.Fragment>
          ))}
        </View>
        <View style={cp.stepsLabels}>
          <Text style={[cp.stepLabel, etape === 1 && cp.stepLabelActive]}>Informations</Text>
          <Text style={[cp.stepLabel, etape === 2 && cp.stepLabelActive]}>Sécurité</Text>
        </View>

        {/* Contenu */}
        <View style={cp.formCard}>
          {etape === 1 ? renderEtape1() : renderEtape2()}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const cp = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, paddingTop: 60 },
  back: { position: 'absolute', top: 52, left: 20, zIndex: 10, padding: 6 },

  // Hero
  heroWrap: { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  heroCircle: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center', marginBottom: 14,
    shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35, shadowRadius: 12, elevation: 8,
  },
  heroTitle: { fontSize: 24, fontWeight: 'bold', color: COLORS.secondary, marginBottom: 6 },
  heroSub: { fontSize: 13, color: COLORS.gray, textAlign: 'center' },

  // Étapes
  stepsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  stepDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.border, justifyContent: 'center', alignItems: 'center' },
  stepDotActive: { backgroundColor: COLORS.primary },
  stepNum: { fontSize: 14, fontWeight: '700', color: COLORS.gray },
  stepNumActive: { color: '#fff' },
  stepLine: { width: 60, height: 2, backgroundColor: COLORS.border, marginHorizontal: 8 },
  stepLineActive: { backgroundColor: COLORS.primary },
  stepsLabels: { flexDirection: 'row', justifyContent: 'center', gap: 80, marginBottom: 16 },
  stepLabel: { fontSize: 11, color: COLORS.gray, fontWeight: '500' },
  stepLabelActive: { color: COLORS.primary, fontWeight: '700' },

  // Carte formulaire
  formCard: {
    backgroundColor: '#fff', borderRadius: 20, padding: 20,
    shadowColor: COLORS.cardShadow, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1, shadowRadius: 12, elevation: 4,
  },

  // Sections
  sectionTitle: { fontSize: 11, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 1, marginTop: 16, marginBottom: 12 },

  // Logo
  logoSection: { marginBottom: 4 },
  logoPicker: { borderWidth: 2, borderColor: COLORS.border, borderStyle: 'dashed', borderRadius: 16, overflow: 'hidden' },
  logoPlaceholder: { alignItems: 'center', padding: 24, gap: 8 },
  logoIconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.primaryPastel, justifyContent: 'center', alignItems: 'center' },
  logoPickerText: { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  logoPickerSub: { fontSize: 11, color: COLORS.gray },
  logoPreviewWrap: { position: 'relative' },
  logoPreview: { width: '100%', height: 140, resizeMode: 'cover' },
  logoRemove: { position: 'absolute', top: 8, right: 8, backgroundColor: '#fff', borderRadius: 12 },

  // Champs
  row: { flexDirection: 'row' },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 12, backgroundColor: COLORS.background, overflow: 'hidden' },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: COLORS.secondary },
  eyeBtn: { paddingHorizontal: 12, paddingVertical: 12 },
  fieldHint: { fontSize: 12, color: COLORS.gray, marginBottom: 16, lineHeight: 18 },

  // Force mot de passe
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  strengthBar: { flex: 1, height: 4, borderRadius: 2 },
  strengthLabel: { fontSize: 11, color: COLORS.gray, width: 40, textAlign: 'right' },

  // Validation
  errorText: { fontSize: 12, color: COLORS.danger, marginTop: 4 },
  successText: { fontSize: 12, color: COLORS.primary, marginTop: 4 },

  // Devise
  deviseInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primaryPastel, borderRadius: 10, padding: 10, marginTop: -6, marginBottom: 8 },
  deviseInfoText: { fontSize: 12, color: COLORS.primaryDark, flex: 1 },

  // Récap étape 2
  retourBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  retourText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  recapCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.primaryPastel,
    borderRadius: 14, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: COLORS.primaryLight,
  },
  recapLogo: { width: 48, height: 48, borderRadius: 10, resizeMode: 'cover' },
  recapNom: { fontSize: 15, fontWeight: '700', color: COLORS.secondary },
  recapEmail: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  recapDetail: { fontSize: 12, color: COLORS.gray, marginTop: 1 },
  devisePill: { backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start', marginTop: 4 },
  devisePillText: { fontSize: 11, color: '#fff', fontWeight: '700' },

  // Bouton principal
  btnPrimary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: COLORS.primary, borderRadius: 14, padding: 16, marginTop: 20,
    shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3,
    shadowRadius: 8, elevation: 6,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  // Note essai
  trialNote: { textAlign: 'center', fontSize: 12, color: COLORS.gray, marginTop: 16, lineHeight: 18 },
});