// app/(app)/employes.tsx 
import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal,
  TextInput, ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { utilisateurService } from "../../../src/services/utilisateurService";
import { roleService } from "../../../src/services/roleService";
import { Employe, Role } from "../../../src/types";
import { EmptyState } from "../../../src/components/shared/EmptyState";
import { SearchBar } from "../../../src/components/shared/SearchBar";
import { COLORS } from "../../../src/constants/colors";
import { useAuth } from "../../../src/context/AuthContext";
import { ROLES } from "../../../src/constants/roles";
import { useNavigationHistory } from "@/src/context/NavigationHistoryContext";

const ROLE_COLORS: Record<string, string> = {
  vendeur: "#3498db",
  caissier: "#e67e22",
  gestionnaire_stock: "#9b59b6",
};

export default function EmployesScreen() {
  const router = useRouter();
  const history = useNavigationHistory();
  const { user } = useAuth();
  const canManage = user?.role === ROLES.PROPRIETAIRE || user?.role === ROLES.ADMIN;

  const [employes, setEmployes]     = useState<Employe[]>([]);
  const [filtres, setFiltres]       = useState<Employe[]>([]);
  const [roles, setRoles]           = useState<Role[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch]         = useState("");
  const [modal, setModal]           = useState(false);
  const [saving, setSaving]         = useState(false);
  const [form, setForm]             = useState({ nom:"", email:"", mot_de_passe:"", id_role:0 });
  const [showPass, setShowPass]     = useState(false);

  const load = useCallback(async () => {
    try {
      const [empRes, roleRes] = await Promise.all([
        utilisateurService.getEmployes(),
        roleService.getRoles(),
      ]);
      setEmployes(empRes.data);
      setFiltres(empRes.data);
      setRoles(roleRes.data.filter((r: Role) => !["admin","proprietaire"].includes(r.name)));
    } catch {
      Alert.alert("Erreur", "Impossible de charger les employés");
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltres(q
      ? employes.filter(e =>
          e.nom.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q) ||
          (e.role_name||"").toLowerCase().includes(q))
      : employes
    );
  }, [search, employes]);

  const toggleActif = (emp: Employe) => {
    const action = emp.est_actif ? "désactiver" : "activer";
    Alert.alert(
      (emp.est_actif ? "Désactiver" : "Activer") + " cet employé ?",
      emp.nom + " sera " + (emp.est_actif ? "suspendu" : "réactivé") + ".",
      [
        { text: "Annuler", style: "cancel" },
        { text: emp.est_actif ? "Désactiver" : "Activer",
          style: emp.est_actif ? "destructive" : "default",
          onPress: async () => {
            try {
              await utilisateurService.updateUser(emp.id, { est_actif: !emp.est_actif });
              load();
            } catch { Alert.alert("Erreur", "Impossible de modifier"); }
          }
        },
      ]
    );
  };

  const handleSave = async () => {
    if (!form.nom.trim() || !form.email.trim() || !form.mot_de_passe || !form.id_role) {
      Alert.alert("Erreur", "Tous les champs sont requis");
      return;
    }
    if (form.mot_de_passe.length < 6) {
      Alert.alert("Erreur", "Mot de passe : minimum 6 caractères");
      return;
    }
    setSaving(true);
    try {
      await utilisateurService.addEmploye(form);
      setModal(false);
      setForm({ nom:"", email:"", mot_de_passe:"", id_role:0 });
      load();
      Alert.alert("✅", "Employé ajouté avec succès");
    } catch (e: any) {
      Alert.alert("Erreur", e.response?.data?.detail || "Erreur lors de l ajout");
    } finally { setSaving(false); }
  };

  if (loading) return <View style={e.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;

  const actifs   = employes.filter(emp => emp.est_actif).length;
  const inactifs = employes.filter(emp => !emp.est_actif).length;

  return (
    <View style={e.container}>
      <View style={e.header}>
        <Text style={e.title}>Employés</Text>
        {canManage && (
          <TouchableOpacity style={e.addBtn} onPress={() => setModal(true)}>
            <Ionicons name="add" size={22} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      <View style={e.statsRow}>
        <View style={e.statBox}>
          <Text style={e.statNum}>{employes.length}</Text>
          <Text style={e.statLabel}>Total</Text>
        </View>
        <View style={[e.statBox, { backgroundColor: COLORS.primaryLight }]}>
          <Text style={[e.statNum, { color: COLORS.primary }]}>{actifs}</Text>
          <Text style={e.statLabel}>En service</Text>
        </View>
        <View style={[e.statBox, { backgroundColor: "#fdedec" }]}>
          <Text style={[e.statNum, { color: COLORS.danger }]}>{inactifs}</Text>
          <Text style={e.statLabel}>Suspendus</Text>
        </View>
      </View>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Nom, email, rôle..." />

      <FlatList
        data={filtres}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingVertical: 8 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[COLORS.primary]} />}
        ListEmptyComponent={<EmptyState icon="people-outline" title="Aucun employé" subtitle="Ajoutez votre premier employé" />}
        renderItem={({ item }) => {
          const roleColor = ROLE_COLORS[item.role_name||""] || COLORS.gray;
          return (
            <TouchableOpacity
              style={[e.card, !item.est_actif && e.cardInactive]}
              onPress={() => canManage ? history.push(("/(app)/employes/" + item.id) as any) : undefined}
              activeOpacity={canManage ? 0.75 : 1}
            >
              <View style={[e.avatar, { backgroundColor: item.est_actif ? COLORS.primaryLight : COLORS.grayLight }]}>
                <Text style={[e.avatarText, { color: item.est_actif ? COLORS.primary : COLORS.gray }]}>
                  {item.nom.charAt(0).toUpperCase()}
                </Text>
                <View style={[e.statusDot, { backgroundColor: item.est_actif ? COLORS.primary : COLORS.danger }]} />
              </View>
              <View style={e.info}>
                <Text style={e.nom}>{item.nom}</Text>
                <Text style={e.email}>{item.email}</Text>
                <View style={e.metaRow}>
                  <View style={[e.rolePill, { backgroundColor: roleColor + "20" }]}>
                    <Text style={[e.roleText, { color: roleColor }]}>{item.role_name || "—"}</Text>
                  </View>
                  <Text style={[e.statusText, { color: item.est_actif ? COLORS.primary : COLORS.danger }]}>
                    {item.est_actif ? "En service" : "Suspendu"}
                  </Text>
                </View>
              </View>
              {canManage && (
                <View style={e.actions}>
                  <TouchableOpacity style={e.actionBtn} onPress={() => history.push(("/(app)/employes/" + item.id) as any)}>
                    <Ionicons name="pencil" size={15} color={COLORS.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[e.actionBtn, { marginTop:6, backgroundColor: item.est_actif ? "#fdedec" : COLORS.primaryLight }]}
                    onPress={() => toggleActif(item)}
                  >
                    <Ionicons name={item.est_actif ? "close" : "checkmark"} size={15} color={item.est_actif ? COLORS.danger : COLORS.primary} />
                  </TouchableOpacity>
                </View>
              )}
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={modal} animationType="slide" transparent>
        <View style={e.overlay}>
          <View style={e.modalBox}>
            <View style={e.modalHeader}>
              <View style={e.modalIconBox}><Ionicons name="person-add" size={20} color={COLORS.primary} /></View>
              <Text style={e.modalTitle}>Nouvel employé</Text>
              <TouchableOpacity onPress={() => setModal(false)}><Ionicons name="close" size={22} color={COLORS.gray} /></TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={e.fieldLabel}>Nom complet *</Text>
              <TextInput style={e.input} placeholder="Jean Dupont" value={form.nom} onChangeText={v => setForm(f => ({...f, nom:v}))} autoCapitalize="words" />
              <Text style={e.fieldLabel}>Email *</Text>
              <TextInput style={e.input} placeholder="email@pharmacie.mg" value={form.email} onChangeText={v => setForm(f => ({...f, email:v}))} keyboardType="email-address" autoCapitalize="none" />
              <Text style={e.fieldLabel}>Mot de passe * (min. 6 caractères)</Text>
              <View style={e.passRow}>
                <TextInput style={[e.input, { flex:1 }]} placeholder="Mot de passe" value={form.mot_de_passe} onChangeText={v => setForm(f => ({...f, mot_de_passe:v}))} secureTextEntry={!showPass} autoCapitalize="none" />
                <TouchableOpacity style={e.eyeBtn} onPress={() => setShowPass(v => !v)}>
                  <Ionicons name={showPass ? "eye-off-outline" : "eye-outline"} size={20} color={COLORS.gray} />
                </TouchableOpacity>
              </View>
              <Text style={e.fieldLabel}>Rôle *</Text>
              <View style={e.rolesRow}>
                {roles.map(r => (
                  <TouchableOpacity key={r.id} style={[e.roleChip, form.id_role === r.id && e.roleChipActive]} onPress={() => setForm(f => ({...f, id_role:r.id}))}>
                    <Text style={[e.roleChipText, form.id_role === r.id && e.roleChipTextActive]}>{r.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={e.modalBtns}>
                <TouchableOpacity style={e.cancelBtn} onPress={() => setModal(false)}>
                  <Text style={e.cancelText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[e.saveBtn, saving && { opacity:0.7 }]} onPress={handleSave} disabled={saving}>
                  {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={e.saveText}>Ajouter</Text>}
                </TouchableOpacity>
              </View>
              <View style={{ height:20 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const e = StyleSheet.create({
  container:{ flex:1, backgroundColor:COLORS.background },
  centered:{ flex:1, justifyContent:"center", alignItems:"center" },
  header:{ flexDirection:"row", justifyContent:"space-between", alignItems:"center", paddingHorizontal:16, paddingVertical:14, backgroundColor:"#fff", borderBottomWidth:1, borderBottomColor:COLORS.border },
  title:{ fontSize:22, fontWeight:"bold", color:COLORS.secondary },
  addBtn:{ backgroundColor:COLORS.primary, width:38, height:38, borderRadius:19, justifyContent:"center", alignItems:"center" },
  statsRow:{ flexDirection:"row", gap:8, padding:12, backgroundColor:"#fff", borderBottomWidth:1, borderBottomColor:COLORS.border },
  statBox:{ flex:1, alignItems:"center", padding:8, borderRadius:10, backgroundColor:COLORS.grayLight },
  statNum:{ fontSize:22, fontWeight:"bold", color:COLORS.secondary },
  statLabel:{ fontSize:11, color:COLORS.gray, marginTop:2 },
  card:{ flexDirection:"row", alignItems:"center", backgroundColor:"#fff", marginHorizontal:12, marginBottom:6, borderRadius:12, padding:12, elevation:2 },
  cardInactive:{ opacity:0.6 },
  avatar:{ width:48, height:48, borderRadius:24, justifyContent:"center", alignItems:"center", marginRight:12, position:"relative" },
  avatarText:{ fontSize:20, fontWeight:"bold" },
  statusDot:{ position:"absolute", bottom:1, right:1, width:12, height:12, borderRadius:6, borderWidth:2, borderColor:"#fff" },
  info:{ flex:1 },
  nom:{ fontSize:15, fontWeight:"600", color:COLORS.secondary },
  email:{ fontSize:12, color:COLORS.gray, marginTop:2 },
  metaRow:{ flexDirection:"row", alignItems:"center", gap:8, marginTop:5 },
  rolePill:{ paddingHorizontal:8, paddingVertical:3, borderRadius:10 },
  roleText:{ fontSize:11, fontWeight:"600" },
  statusText:{ fontSize:11, fontWeight:"500" },
  actions:{ flexDirection:"column", alignItems:"center", gap:4 },
  actionBtn:{ width:30, height:30, borderRadius:8, backgroundColor:COLORS.primaryLight, justifyContent:"center", alignItems:"center" },
  overlay:{ flex:1, backgroundColor:"rgba(0,0,0,0.5)", justifyContent:"flex-end" },
  modalBox:{ backgroundColor:"#fff", borderTopLeftRadius:24, borderTopRightRadius:24, padding:20, maxHeight:"90%" },
  modalHeader:{ flexDirection:"row", alignItems:"center", gap:10, marginBottom:16 },
  modalIconBox:{ width:38, height:38, borderRadius:10, backgroundColor:COLORS.primaryLight, justifyContent:"center", alignItems:"center" },
  modalTitle:{ flex:1, fontSize:16, fontWeight:"700", color:COLORS.secondary },
  fieldLabel:{ fontSize:13, fontWeight:"600", color:COLORS.secondary, marginBottom:6, marginTop:14 },
  input:{ borderWidth:1.5, borderColor:COLORS.border, borderRadius:10, paddingHorizontal:12, paddingVertical:11, fontSize:15, color:COLORS.secondary, backgroundColor:"#fff" },
  passRow:{ flexDirection:"row", alignItems:"center", borderWidth:1.5, borderColor:COLORS.border, borderRadius:10, overflow:"hidden" },
  eyeBtn:{ paddingHorizontal:12, height:46, justifyContent:"center" },
  rolesRow:{ flexDirection:"row", flexWrap:"wrap", gap:8 },
  roleChip:{ paddingHorizontal:14, paddingVertical:8, borderRadius:20, borderWidth:1.5, borderColor:COLORS.border, backgroundColor:"#fff" },
  roleChipActive:{ backgroundColor:COLORS.primary, borderColor:COLORS.primary },
  roleChipText:{ fontSize:13, color:COLORS.gray },
  roleChipTextActive:{ color:"#fff", fontWeight:"600" },
  modalBtns:{ flexDirection:"row", gap:10, marginTop:20 },
  cancelBtn:{ flex:1, padding:13, borderRadius:10, borderWidth:1.5, borderColor:COLORS.border, alignItems:"center" },
  cancelText:{ fontSize:15, color:COLORS.gray },
  saveBtn:{ flex:1, padding:13, borderRadius:10, backgroundColor:COLORS.primary, alignItems:"center" },
  saveText:{ fontSize:15, color:"#fff", fontWeight:"700" },
});