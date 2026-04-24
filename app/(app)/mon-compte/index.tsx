// app/(app)/mon-compte.tsx — Pharmy-C v4.3
// Amélioré : intégration de la configuration imprimante ticket
// ============================================================
import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, Modal,
} from 'react-native';
import { Ionicons }   from '@expo/vector-icons';
import { useRouter }  from 'expo-router';
import { useAuth }    from '../../../src/context/AuthContext';
import { utilisateurService } from '../../../src/services/utilisateurService';
import { COLORS }     from '../../../src/constants/colors';
import { ROLES }      from '../../../src/constants/roles';
import api            from '../../../src/services/api';

// ─── Libellés et couleurs des rôles ──────────────────────────
const ROLE_LABELS: Record<string, string> = {
  admin:              'Administrateur',
  proprietaire:       'Propriétaire',
  vendeur:            'Vendeur',
  caissier:           'Caissier',
  gestionnaire_stock: 'Gestionnaire stock',
};

const ROLE_COLORS: Record<string, string> = {
  admin:              '#9b59b6',
  proprietaire:       COLORS.primary,
  vendeur:            COLORS.info,
  caissier:           COLORS.warning,
  gestionnaire_stock: '#e67e22',
};

// ─── Force du mot de passe ────────────────────────────────────
function calculerForce(mdp: string): { niveau: number; label: string; couleur: string } {
  const len      = mdp.length;
  const hasMaj   = /[A-Z]/.test(mdp);
  const hasNum   = /[0-9]/.test(mdp);
  const hasSpec  = /[^A-Za-z0-9]/.test(mdp);

  let score = 0;
  if (len >= 6)  score++;
  if (len >= 10) score++;
  if (hasMaj || hasNum) score++;
  if (hasSpec)   score++;

  if (score <= 1) return { niveau: 1, label: 'Faible',  couleur: COLORS.danger  };
  if (score === 2) return { niveau: 2, label: 'Moyen',   couleur: COLORS.warning };
  if (score === 3) return { niveau: 3, label: 'Bon',     couleur: COLORS.info    };
  return              { niveau: 4, label: 'Fort 💪', couleur: COLORS.primary };
}

// ─────────────────────────────────────────────────────────────
export default function MonCompteScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();

  // ── Nom ──────────────────────────────────────────────────
  const [editNom,   setEditNom]   = useState(false);
  const [nom,       setNom]       = useState(user?.nom || '');
  const [savingNom, setSavingNom] = useState(false);

  // ── Mot de passe ─────────────────────────────────────────
  const [showMdpModal,  setShowMdpModal]  = useState(false);
  const [ancienMdp,     setAncienMdp]     = useState('');
  const [nouveauMdp,    setNouveauMdp]    = useState('');
  const [confirmMdp,    setConfirmMdp]    = useState('');
  const [showAncien,    setShowAncien]    = useState(false);
  const [showNouveau,   setShowNouveau]   = useState(false);
  const [showConfirm,   setShowConfirm]   = useState(false);
  const [savingMdp,     setSavingMdp]     = useState(false);

  const isProprietaire = user?.role === ROLES.PROPRIETAIRE || user?.role === ROLES.ADMIN;
  const roleColor      = ROLE_COLORS[user?.role || ''] || COLORS.gray;

  const force = nouveauMdp.length > 0 ? calculerForce(nouveauMdp) : null;

  // ── Modifier le nom ───────────────────────────────────────
  const handleSaveNom = async () => {
    if (!nom.trim()) {
      Alert.alert('Erreur', 'Le nom ne peut pas être vide');
      return;
    }
    setSavingNom(true);
    try {
      await utilisateurService.updateMe({ nom: nom.trim() });
      setEditNom(false);
      Alert.alert('✅', 'Nom mis à jour avec succès');
    } catch {
      Alert.alert('Erreur', 'Impossible de mettre à jour le nom');
    } finally {
      setSavingNom(false);
    }
  };

  // ── Changer le mot de passe ───────────────────────────────
  const handleChangeMdp = async () => {
    if (!ancienMdp || !nouveauMdp || !confirmMdp) {
      Alert.alert('Erreur', 'Tous les champs sont requis');
      return;
    }
    if (nouveauMdp.length < 6) {
      Alert.alert('Erreur', 'Le nouveau mot de passe doit contenir au moins 6 caractères');
      return;
    }
    if (nouveauMdp !== confirmMdp) {
      Alert.alert('Erreur', 'Les nouveaux mots de passe ne correspondent pas');
      return;
    }
    setSavingMdp(true);
    try {
      await api.patch('/utilisateurs/me/password', {
        ancien_mot_de_passe:  ancienMdp,
        nouveau_mot_de_passe: nouveauMdp,
      });
      setShowMdpModal(false);
      setAncienMdp(''); setNouveauMdp(''); setConfirmMdp('');
      Alert.alert('✅', 'Mot de passe changé avec succès');
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Mot de passe actuel incorrect');
    } finally {
      setSavingMdp(false);
    }
  };

  const fermerModalMdp = () => {
    setShowMdpModal(false);
    setAncienMdp(''); setNouveauMdp(''); setConfirmMdp('');
    setShowAncien(false); setShowNouveau(false); setShowConfirm(false);
  };

  // ── Déconnexion ───────────────────────────────────────────
  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: logout },
    ]);
  };

  // ── Navigation pharmacie ──────────────────────────────────
  const handlePharmaciePress = () => {
    if (!isProprietaire) {
      Alert.alert(
        '⚠️ Accès non autorisé',
        'Seul le propriétaire peut modifier les informations de la pharmacie.',
        [{ text: 'OK' }]
      );
      return;
    }
    router.push('/(app)/mon-compte/pharmacie' as any);
  };

  // ════════════════════════════════════════════════════════
  return (
    <ScrollView style={mc.container} showsVerticalScrollIndicator={false}>

      {/* ── Profil ── */}
      <View style={mc.profileCard}>
        <View style={[mc.avatar, { borderColor: roleColor }]}>
          <Text style={mc.avatarText}>{(user?.nom || 'U').charAt(0).toUpperCase()}</Text>
          <View style={[mc.onlineDot, { backgroundColor: user?.est_actif ? COLORS.primary : COLORS.danger }]} />
        </View>

        {editNom ? (
          <View style={mc.editRow}>
            <TextInput
              style={mc.editInput}
              value={nom}
              onChangeText={setNom}
              autoFocus
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={handleSaveNom}
            />
            <TouchableOpacity style={mc.editOkBtn} onPress={handleSaveNom} disabled={savingNom}>
              {savingNom
                ? <ActivityIndicator color="#fff" size="small" />
                : <Ionicons name="checkmark" size={18} color="#fff" />}
            </TouchableOpacity>
            <TouchableOpacity
              style={mc.editCancelBtn}
              onPress={() => { setEditNom(false); setNom(user?.nom || ''); }}
            >
              <Ionicons name="close" size={18} color={COLORS.gray} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={mc.nameRow} onPress={() => setEditNom(true)}>
            <Text style={mc.userName}>{user?.nom}</Text>
            <View style={mc.editTag}>
              <Ionicons name="pencil" size={12} color={COLORS.primary} />
              <Text style={mc.editTagText}>Modifier</Text>
            </View>
          </TouchableOpacity>
        )}

        <Text style={mc.userEmail}>{user?.email}</Text>

        <View style={[mc.roleBadge, { backgroundColor: roleColor + '18', borderColor: roleColor + '40' }]}>
          <View style={[mc.roleDot, { backgroundColor: roleColor }]} />
          <Text style={[mc.roleText, { color: roleColor }]}>
            {ROLE_LABELS[user?.role || ''] || user?.role}
          </Text>
        </View>

        <View style={mc.statusRow}>
          <Ionicons
            name={user?.est_actif ? 'checkmark-circle' : 'close-circle'}
            size={14}
            color={user?.est_actif ? COLORS.primary : COLORS.danger}
          />
          <Text style={[mc.statusText, { color: user?.est_actif ? COLORS.primary : COLORS.danger }]}>
            {`Compte ${user?.est_actif ? 'actif' : 'inactif'}`}
          </Text>
        </View>
      </View>

      {/* ── Informations du compte ── */}
      <SectionCard title="Informations du compte" icon="person-circle-outline">
        <InfoRow icon="mail-outline"    label="Email"       value={user?.email || '—'} />
        <InfoRow icon="id-card-outline" label="Identifiant" value={`#${user?.id}`} />
        <InfoRow
          icon="business-outline"
          label="Pharmacie"
          value={user?.pharmacie_id ? `Pharmacie #${user.pharmacie_id}` : 'Non associée'}
          valueColor={user?.pharmacie_id ? COLORS.primary : COLORS.gray}
        />
      </SectionCard>

      {/* ── Pharmacie ── */}
      <SectionCard title="Pharmacie" icon="business-outline">
        <TouchableOpacity style={mc.actionRow} onPress={handlePharmaciePress}>
          <View style={[mc.actionIcon, { backgroundColor: COLORS.primaryLight }]}>
            <Ionicons name="business-outline" size={18} color={COLORS.primary} />
          </View>
          <View style={mc.actionContent}>
            <Text style={mc.actionLabel}>Modifier la pharmacie</Text>
            <Text style={mc.actionSub}>
              {isProprietaire ? 'Logo, devise, coordonnées...' : 'Réservé au propriétaire'}
            </Text>
          </View>
          <Ionicons
            name={isProprietaire ? 'chevron-forward' : 'lock-closed-outline'}
            size={18}
            color={isProprietaire ? COLORS.grayLight : COLORS.danger}
          />
        </TouchableOpacity>
      </SectionCard>

      {/* ── Sécurité ── */}
      <SectionCard title="Sécurité" icon="shield-outline">
        <TouchableOpacity style={mc.actionRow} onPress={() => setShowMdpModal(true)}>
          <View style={[mc.actionIcon, { backgroundColor: '#ebf5fb' }]}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.info} />
          </View>
          <View style={mc.actionContent}>
            <Text style={mc.actionLabel}>Changer le mot de passe</Text>
            <Text style={mc.actionSub}>Modifiez votre mot de passe actuel</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.grayLight} />
        </TouchableOpacity>

        <TouchableOpacity
          style={mc.actionRow}
          onPress={() => router.push('/mot-de-passe-oublie' as any)}
        >
          <View style={[mc.actionIcon, { backgroundColor: '#fef9e7' }]}>
            <Ionicons name="key-outline" size={18} color={COLORS.warning} />
          </View>
          <View style={mc.actionContent}>
            <Text style={mc.actionLabel}>Mot de passe oublié ?</Text>
            <Text style={mc.actionSub}>Réinitialiser via email</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.grayLight} />
        </TouchableOpacity>
      </SectionCard>

      {/* ── Activité ── */}
      <SectionCard title="Activité" icon="time-outline">
        <TouchableOpacity
          style={mc.actionRow}
          onPress={() => router.push('/(app)/historique' as any)}
        >
          <View style={[mc.actionIcon, { backgroundColor: '#f4ecf7' }]}>
            <Ionicons name="list-outline" size={18} color="#9b59b6" />
          </View>
          <View style={mc.actionContent}>
            <Text style={mc.actionLabel}>Historique des actions</Text>
            <Text style={mc.actionSub}>Voir toutes vos opérations</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.grayLight} />
        </TouchableOpacity>

        <TouchableOpacity
          style={mc.actionRow}
          onPress={() => router.push('/(app)/notifications' as any)}
        >
          <View style={[mc.actionIcon, { backgroundColor: '#fef0e7' }]}>
            <Ionicons name="notifications-outline" size={18} color="#e67e22" />
          </View>
          <View style={mc.actionContent}>
            <Text style={mc.actionLabel}>Notifications</Text>
            <Text style={mc.actionSub}>Gérer vos alertes</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.grayLight} />
        </TouchableOpacity>
      </SectionCard>

      {/* ── NOUVEAU : Impression ── */}
      <SectionCard title="Impression" icon="print-outline">
        <TouchableOpacity
          style={mc.actionRow}
          onPress={() => router.push('/(app)/mon-compte/imprimante')}
        >
          <View style={[mc.actionIcon, { backgroundColor: '#f0e6f6' }]}>
            <Ionicons name="print-outline" size={18} color={COLORS.primary} />
          </View>
          <View style={mc.actionContent}>
            <Text style={mc.actionLabel}>Imprimante ticket</Text>
            <Text style={mc.actionSub}>Configurer l'imprimante thermique (WiFi / Bluetooth)</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.grayLight} />
        </TouchableOpacity>
      </SectionCard>

      {/* ── Déconnexion ── */}
      <TouchableOpacity style={mc.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
        <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
        <Text style={mc.logoutText}>Se déconnecter</Text>
      </TouchableOpacity>

      <Text style={mc.version}>Pharmy-C v4.3 · Tous droits réservés</Text>

      {/* ════════════════════════════════════════════════════
          MODAL — Changement de mot de passe
      ════════════════════════════════════════════════════ */}
      <Modal visible={showMdpModal} animationType="slide" transparent>
        <View style={mc.modalOverlay}>
          <View style={mc.modalCard}>
            <View style={mc.modalHeader}>
              <View style={mc.modalIconWrap}>
                <Ionicons name="lock-closed" size={24} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={mc.modalTitle}>Changer le mot de passe</Text>
                <Text style={mc.modalSub}>Minimum 6 caractères</Text>
              </View>
              <TouchableOpacity onPress={fermerModalMdp}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {/* Mot de passe actuel */}
            <Text style={mc.fieldLabel}>Mot de passe actuel</Text>
            <View style={mc.mdpField}>
              <TextInput
                style={mc.mdpInput}
                placeholder="Votre mot de passe actuel"
                value={ancienMdp}
                onChangeText={setAncienMdp}
                secureTextEntry={!showAncien}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowAncien(v => !v)} style={mc.eyeBtn}>
                <Ionicons name={showAncien ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {/* Nouveau mot de passe */}
            <Text style={mc.fieldLabel}>Nouveau mot de passe</Text>
            <View style={mc.mdpField}>
              <TextInput
                style={mc.mdpInput}
                placeholder="Au moins 6 caractères"
                value={nouveauMdp}
                onChangeText={setNouveauMdp}
                secureTextEntry={!showNouveau}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowNouveau(v => !v)} style={mc.eyeBtn}>
                <Ionicons name={showNouveau ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {force && (
              <View style={mc.forceWrap}>
                {[1, 2, 3, 4].map(i => (
                  <View
                    key={i}
                    style={[
                      mc.forceBar,
                      {
                        backgroundColor: i <= force.niveau
                          ? force.couleur
                          : COLORS.grayLight,
                      },
                    ]}
                  />
                ))}
                <Text style={[mc.forceLabel, { color: force.couleur }]}>
                  {force.label}
                </Text>
              </View>
            )}

            {/* Confirmer nouveau mot de passe */}
            <Text style={mc.fieldLabel}>Confirmer le nouveau mot de passe</Text>
            <View style={[
              mc.mdpField,
              confirmMdp.length > 0 ? {
                borderColor: confirmMdp === nouveauMdp ? COLORS.primary : COLORS.danger,
              } : {},
            ]}>
              <TextInput
                style={mc.mdpInput}
                placeholder="Répétez le nouveau mot de passe"
                value={confirmMdp}
                onChangeText={setConfirmMdp}
                secureTextEntry={!showConfirm}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowConfirm(v => !v)} style={mc.eyeBtn}>
                <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.gray} />
              </TouchableOpacity>
              {confirmMdp.length > 0 && (
                <Ionicons
                  name={confirmMdp === nouveauMdp ? 'checkmark-circle' : 'close-circle'}
                  size={18}
                  color={confirmMdp === nouveauMdp ? COLORS.primary : COLORS.danger}
                  style={{ marginRight: 12 }}
                />
              )}
            </View>

            {confirmMdp.length > 0 && confirmMdp !== nouveauMdp && (
              <Text style={mc.mdpMismatch}>Les mots de passe ne correspondent pas</Text>
            )}

            <View style={mc.modalBtns}>
              <TouchableOpacity style={mc.cancelModalBtn} onPress={fermerModalMdp}>
                <Text style={mc.cancelModalText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[mc.confirmModalBtn, (savingMdp || confirmMdp !== nouveauMdp) && { opacity: 0.6 }]}
                onPress={handleChangeMdp}
                disabled={savingMdp || (confirmMdp.length > 0 && confirmMdp !== nouveauMdp)}
              >
                {savingMdp
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={mc.confirmModalText}>Enregistrer</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </ScrollView>
  );
}

// ─── Composants locaux ────────────────────────────────────────
function SectionCard({ title, icon, children }: {
  title: string; icon: string; children: React.ReactNode;
}) {
  return (
    <View style={mc.sectionCard}>
      <View style={mc.sectionHeader}>
        <Ionicons name={icon as any} size={16} color={COLORS.gray} />
        <Text style={mc.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function InfoRow({ icon, label, value, valueColor }: {
  icon: string; label: string; value: string; valueColor?: string;
}) {
  return (
    <View style={mc.infoRow}>
      <View style={mc.infoIconWrap}>
        <Ionicons name={icon as any} size={18} color={COLORS.gray} />
      </View>
      <View style={mc.infoContent}>
        <Text style={mc.infoLabel}>{label}</Text>
        <Text style={[mc.infoValue, valueColor ? { color: valueColor } : {}]}>{value}</Text>
      </View>
    </View>
  );
}

// ─── Styles (inchangés, tous conservés) ────────────────────────
const mc = StyleSheet.create({
  container:        { flex: 1, backgroundColor: COLORS.background },

  // Profil
  profileCard:      { backgroundColor: '#fff', alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, marginBottom: 10 },
  avatar:           { width: 90, height: 90, borderRadius: 45, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginBottom: 14, borderWidth: 3 },
  avatarText:       { fontSize: 38, fontWeight: 'bold', color: COLORS.primary },
  onlineDot:        { position: 'absolute', bottom: 4, right: 4, width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  nameRow:          { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  userName:         { fontSize: 22, fontWeight: '700', color: COLORS.secondary },
  editTag:          { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: COLORS.primaryLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  editTagText:      { fontSize: 11, color: COLORS.primary, fontWeight: '600' },
  editRow:          { flexDirection: 'row', alignItems: 'center', marginBottom: 8, width: '100%' },
  editInput:        { flex: 1, borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: 10, padding: 9, fontSize: 16, color: COLORS.secondary },
  editOkBtn:        { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  editCancelBtn:    { backgroundColor: COLORS.grayLight, width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginLeft: 6 },
  userEmail:        { fontSize: 13, color: COLORS.gray, marginBottom: 10 },
  roleBadge:        { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, borderWidth: 1, marginBottom: 8 },
  roleDot:          { width: 6, height: 6, borderRadius: 3 },
  roleText:         { fontSize: 13, fontWeight: '700' },
  statusRow:        { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statusText:       { fontSize: 12, fontWeight: '500' },

  // Sections
  sectionCard:      { backgroundColor: '#fff', marginBottom: 10, overflow: 'hidden' },
  sectionHeader:    { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  sectionTitle:     { fontSize: 12, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8 },

  // Info rows
  infoRow:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  infoIconWrap:     { width: 36, height: 36, borderRadius: 8, backgroundColor: COLORS.grayLight, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  infoContent:      { flex: 1 },
  infoLabel:        { fontSize: 11, color: COLORS.gray },
  infoValue:        { fontSize: 14, fontWeight: '600', color: COLORS.secondary, marginTop: 1 },

  // Action rows
  actionRow:        { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  actionIcon:       { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  actionContent:    { flex: 1 },
  actionLabel:      { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  actionSub:        { fontSize: 12, color: COLORS.gray, marginTop: 1 },

  // Logout
  logoutBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fff', margin: 16, padding: 15, borderRadius: 14, borderWidth: 1.5, borderColor: '#fcc' },
  logoutText:       { fontSize: 16, color: COLORS.danger, fontWeight: '700' },
  version:          { textAlign: 'center', color: COLORS.grayLight, fontSize: 11, marginBottom: 30 },

  // Modal mot de passe
  modalOverlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard:        { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader:      { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  modalIconWrap:    { width: 44, height: 44, borderRadius: 12, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  modalTitle:       { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  modalSub:         { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  fieldLabel:       { fontSize: 12, fontWeight: '600', color: COLORS.gray, marginBottom: 6, marginTop: 14 },
  mdpField:         { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10 },
  mdpInput:         { flex: 1, height: 46, paddingHorizontal: 14, fontSize: 15, color: COLORS.secondary },
  eyeBtn:           { paddingHorizontal: 12, height: 46, justifyContent: 'center' },

  forceWrap:        { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, marginBottom: 2 },
  forceBar:         { flex: 1, height: 5, borderRadius: 3 },
  forceLabel:       { fontSize: 11, fontWeight: '700', marginLeft: 6, minWidth: 60 },

  mdpMismatch:      { fontSize: 11, color: COLORS.danger, marginTop: 4, marginLeft: 2 },

  modalBtns:        { flexDirection: 'row', gap: 10, marginTop: 20 },
  cancelModalBtn:   { flex: 1, padding: 13, borderRadius: 12, borderWidth: 1.5, borderColor: COLORS.border, alignItems: 'center' },
  cancelModalText:  { fontSize: 15, color: COLORS.gray, fontWeight: '500' },
  confirmModalBtn:  { flex: 1, padding: 13, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: 'center' },
  confirmModalText: { fontSize: 15, color: '#fff', fontWeight: '700' },
});