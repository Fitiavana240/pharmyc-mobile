// app/(app)/employes/[id].tsx
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert, ScrollView,
  TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { utilisateurService } from '../../../src/services/utilisateurService';
import { roleService } from '../../../src/services/roleService';
import { parseId } from '../../../src/utils/parseId';
import { Employe, Role } from '../../../src/types';
import { COLORS } from '../../../src/constants/colors';
import { ROLES } from '../../../src/constants/roles';
import { useAuth } from '../../../src/context/AuthContext';
const { useNavigationHistory } = require('@/src/context/NavigationHistoryContext');

const ROLE_LABELS: Record<string, string> = {
  vendeur: 'Vendeur', caissier: 'Caissier',
  gestionnaire_stock: 'Gestionnaire stock',
};

export default function EmployeDetailScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const employeId = parseId(id);

  const [employe, setEmploye]   = useState<Employe | null>(null);
  const [roles, setRoles]       = useState<Role[]>([]);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [editMode, setEditMode] = useState(false);

  const [nom, setNom]             = useState('');
  const [telephone, setTelephone] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<number>(0);
  const [nouveauMdp, setNouveauMdp] = useState('');
  const [showMdp, setShowMdp]     = useState(false);

  const estProprietaire = user?.role === ROLES.PROPRIETAIRE || user?.role === ROLES.ADMIN;

  useEffect(() => {
    if (!employeId) { Alert.alert('Erreur', 'ID invalide'); history.goBack(); return; }

    Promise.all([
      utilisateurService.getEmploye(employeId),
      roleService.getRoles(),
    ]).then(([empRes, roleRes]) => {
      const emp = empRes.data;
      setEmploye(emp);
      setNom(emp.nom || '');
      setTelephone(emp.telephone || '');
      setSelectedRoleId(emp.id_role || 0);
      setRoles(roleRes.data.filter((r: Role) => !['admin', 'proprietaire'].includes(r.name)));
    }).catch(() => {
      Alert.alert('Erreur', 'Employé introuvable');
      history.goBack();
    }).finally(() => setLoading(false));
  }, [employeId]);

  const handleToggleActif = async () => {
    if (!employe) return;
    const action = employe.est_actif ? 'désactiver' : 'activer';
    Alert.alert(`${employe.est_actif ? 'Désactiver' : 'Activer'} cet employé ?`, '', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Confirmer',
        onPress: async () => {
          await utilisateurService.updateUser(employe.id, { est_actif: !employe.est_actif });
          setEmploye(prev => prev ? { ...prev, est_actif: !prev.est_actif } : prev);
        },
      },
    ]);
  };
  const handleSave = async () => {
    if (!employe || !nom.trim()) { Alert.alert('Erreur', 'Le nom est requis'); return; }
    if (nouveauMdp && nouveauMdp.length < 6) {
      Alert.alert('Erreur', 'Mot de passe min. 6 caractères');
      return;
    }

    setSaving(true);
    try {
      await utilisateurService.updateUser(employe.id, {
        nom: nom.trim(),
        telephone: telephone.trim() || undefined,
        id_role: selectedRoleId || undefined,
        ...(nouveauMdp ? { mot_de_passe: nouveauMdp } : {}),
      });
      setEditMode(false);
      setNouveauMdp('');
      Alert.alert('✅', 'Employé mis à jour');
      // ✅ Remplacement par la liste des employés
      history.goBack();
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.detail || 'Erreur lors de la mise à jour');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !employe) {
    return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={d.header}>
        <TouchableOpacity onPress={history.goBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <Text style={d.title} numberOfLines={1}>{employe.nom}</Text>
        {estProprietaire && (
          <TouchableOpacity
            style={[d.editBtn, editMode && { backgroundColor: COLORS.primary }]}
            onPress={() => editMode ? handleSave() : setEditMode(true)}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator color="#fff" size="small" />
              : <Ionicons name={editMode ? 'checkmark' : 'pencil'} size={18} color={editMode ? '#fff' : COLORS.primary} />
            }
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={d.body} keyboardShouldPersistTaps="handled">

        <View style={d.profileCard}>
          <View style={[d.avatar, { borderColor: employe.est_actif ? COLORS.primary : COLORS.danger }]}>
            <Text style={d.avatarText}>{employe.nom.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={[d.statusBadge, { backgroundColor: employe.est_actif ? '#e8f8f5' : '#fdedec' }]}>
            <Ionicons
              name={employe.est_actif ? 'checkmark-circle' : 'close-circle'}
              size={14}
              color={employe.est_actif ? COLORS.primary : COLORS.danger}
            />
            <Text style={[d.statusText, { color: employe.est_actif ? COLORS.primary : COLORS.danger }]}>
              {employe.est_actif ? 'En service' : 'Inactif'}
            </Text>
          </View>
          <Text style={d.emailText}>{employe.email}</Text>
        </View>

        <View style={d.section}>
          <Text style={d.sectionTitle}>Informations</Text>

          {editMode ? (
            <>
              <View style={d.field}>
                <Text style={d.label}>Nom *</Text>
                <TextInput style={d.input} value={nom} onChangeText={setNom} autoCapitalize="words" />
              </View>
              <View style={d.field}>
                <Text style={d.label}>Téléphone</Text>
                <TextInput style={d.input} value={telephone} onChangeText={setTelephone} keyboardType="phone-pad" />
              </View>
              <View style={d.field}>
                <Text style={d.label}>Nouveau mot de passe (laisser vide pour ne pas changer)</Text>
                <View style={d.mdpRow}>
                  <TextInput
                    style={[d.input, { flex: 1, marginBottom: 0 }]}
                    value={nouveauMdp}
                    onChangeText={setNouveauMdp}
                    placeholder="Min. 6 caractères"
                    secureTextEntry={!showMdp}
                  />
                  <TouchableOpacity onPress={() => setShowMdp(v => !v)} style={d.eyeBtn}>
                    <Ionicons name={showMdp ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.gray} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={d.label}>Rôle</Text>
              <View style={d.rolesRow}>
                {roles.map(r => (
                  <TouchableOpacity
                    key={r.id}
                    style={[d.roleChip, selectedRoleId === r.id && d.roleChipActive]}
                    onPress={() => setSelectedRoleId(r.id)}
                  >
                    <Text style={[d.roleChipText, selectedRoleId === r.id && { color: '#fff' }]}>
                      {ROLE_LABELS[r.name] || r.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : (
            <>
              {[
                { label: 'Nom', value: employe.nom },
                { label: 'Email', value: employe.email },
                { label: 'Téléphone', value: employe.telephone || '—' },
                { label: 'Rôle', value: ROLE_LABELS[employe.role_name || ''] || employe.role_name || '—' },
                { label: 'Pharmacie ID', value: String(employe.id_pharmacie || '—') },
              ].map(item => (
                <View key={item.label} style={d.infoRow}>
                  <Text style={d.infoLabel}>{item.label}</Text>
                  <Text style={d.infoValue}>{item.value}</Text>
                </View>
              ))}
            </>
          )}
        </View>

        {estProprietaire && !editMode && (
          <View style={d.actionsSection}>
            <TouchableOpacity
              style={[d.actionBtn, { borderColor: employe.est_actif ? COLORS.danger : COLORS.primary }]}
              onPress={handleToggleActif}
            >
              <Ionicons
                name={employe.est_actif ? 'close-circle-outline' : 'checkmark-circle-outline'}
                size={20}
                color={employe.est_actif ? COLORS.danger : COLORS.primary}
              />
              <Text style={[d.actionBtnText, { color: employe.est_actif ? COLORS.danger : COLORS.primary }]}>
                {employe.est_actif ? 'Désactiver l\'employé' : 'Réactiver l\'employé'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {editMode && (
          <TouchableOpacity
            style={d.cancelEditBtn}
            onPress={() => { setEditMode(false); setNouveauMdp(''); }}
          >
            <Text style={{ color: COLORS.gray, fontWeight: '500' }}>Annuler les modifications</Text>
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const d = StyleSheet.create({
  header:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:          { flex: 1, fontSize: 17, fontWeight: '700', color: COLORS.secondary, textAlign: 'center' },
  editBtn:        { width: 36, height: 36, borderRadius: 10, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  body:           { padding: 16 },
  profileCard:    { alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 24, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  avatar:         { width: 72, height: 72, borderRadius: 36, borderWidth: 3, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  avatarText:     { fontSize: 30, fontWeight: 'bold', color: COLORS.primary },
  statusBadge:    { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, marginBottom: 6 },
  statusText:     { fontSize: 13, fontWeight: '700' },
  emailText:      { fontSize: 13, color: COLORS.gray },
  section:        { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12 },
  sectionTitle:   { fontSize: 13, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 },
  infoRow:        { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  infoLabel:      { fontSize: 13, color: COLORS.gray },
  infoValue:      { fontSize: 14, fontWeight: '600', color: COLORS.secondary },
  field:          { marginBottom: 12 },
  label:          { fontSize: 13, fontWeight: '600', color: COLORS.secondary, marginBottom: 6 },
  input:          { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 11, fontSize: 15, color: COLORS.secondary, backgroundColor: '#fff' },
  mdpRow:         { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, backgroundColor: '#fff' },
  eyeBtn:         { padding: 12 },
  rolesRow:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  roleChip:       { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: COLORS.border },
  roleChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  roleChipText:   { fontSize: 13, color: COLORS.gray, fontWeight: '500' },
  actionsSection: { marginBottom: 12 },
  actionBtn:      { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1.5, elevation: 1 },
  actionBtnText:  { fontSize: 15, fontWeight: '600' },
  cancelEditBtn:  { alignItems: 'center', padding: 14 },
});



// ============================================================