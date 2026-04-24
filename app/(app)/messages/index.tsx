// app/(app)/messages/index.tsx — Pharmy-C v4.2
// ============================================================
// Liste des conversations + bouton "Nouvelle conversation"
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { messageService } from '../../../src/services/messageService';
import { formatDateTime }  from '../../../src/utils/formatters';
import { EmptyState }      from '../../../src/components/shared/EmptyState';
import { COLORS }          from '../../../src/constants/colors';
import { useAuth }         from '../../../src/context/AuthContext';
import { ROLES }           from '../../../src/constants/roles';

interface Employe { id: number; nom: string; role: string; online: boolean; }
interface Fournisseur { id: number; nom: string; email?: string; }

export default function MessagesScreen() {
  const router   = useRouter();
  const { user } = useAuth();
  const role     = user?.role || '';

  const [conversations,  setConversations]  = useState<any[]>([]);
  const [employes,       setEmployes]       = useState<Employe[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [refreshing,     setRefreshing]     = useState(false);
  const [showNewModal,   setShowNewModal]   = useState(false);
  const [newTab,         setNewTab]         = useState<'employe'|'fournisseur'>('employe');

  const load = useCallback(async () => {
    try {
      const [convRes, empRes] = await Promise.allSettled([
        messageService.getConversations(),
        messageService.getEmployes(),
      ]);
      if (convRes.status === 'fulfilled') {
        const d = (convRes.value as any)?.data ?? convRes.value;
        setConversations(Array.isArray(d) ? d : []);
      }
      if (empRes.status === 'fulfilled') {
        const d = (empRes.value as any)?.data ?? empRes.value;
        setEmployes(Array.isArray(d) ? d : []);
      }
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les messages');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const demarrerConversation = async (participantId: number, nom: string) => {
    try {
      const res  = await messageService.creerConversation({ participant_ids: [participantId] });
      const conv = (res as any)?.data ?? res;
      setShowNewModal(false);
      router.push(`/(app)/messages/${conv.id}` as any);
    } catch {
      Alert.alert('Erreur', 'Impossible de créer la conversation');
    }
  };

  const demarrerConvFournisseur = async (fournisseurId: number, nom: string) => {
    try {
      const res  = await messageService.creerConversation({
        sujet:          `Discussion avec ${nom}`,
        id_fournisseur: fournisseurId,
      });
      const conv = (res as any)?.data ?? res;
      setShowNewModal(false);
      router.push(`/(app)/messages/${conv.id}` as any);
    } catch {
      Alert.alert('Erreur', 'Impossible de créer la conversation');
    }
  };

  if (loading) return (
    <View style={ms.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  const totalNonLus = conversations.reduce((s, c) => s + (c.non_lus ?? 0), 0);

  return (
    <View style={ms.container}>
      {/* Header */}
      <View style={ms.header}>
        <View>
          <Text style={ms.title}>Messages</Text>
          {totalNonLus > 0 && (
            <Text style={ms.subtitle}>{totalNonLus} message{totalNonLus > 1 ? 's' : ''} non lu{totalNonLus > 1 ? 's' : ''}</Text>
          )}
        </View>
        <TouchableOpacity style={ms.addBtn} onPress={() => setShowNewModal(true)}>
          <Ionicons name="create-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Liste conversations */}
      <FlatList
        data={conversations}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}
            colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="chatbubbles-outline"
            title="Aucune conversation"
            subtitle="Touchez le bouton ✏️ pour démarrer une discussion"
          />
        }
        renderItem={({ item }) => {
          const autreParticipant = item.participants?.find((p: any) => p.id !== user?.id);
          const nom    = item.fournisseur?.nom
            ?? autreParticipant?.nom
            ?? item.sujet
            ?? 'Conversation';
          const isOnline = autreParticipant?.online ?? false;
          const isFournisseur = item.type_conv === 'fournisseur';

          return (
            <TouchableOpacity
              style={ms.convCard}
              onPress={() => router.push(`/(app)/messages/${item.id}` as any)}
              activeOpacity={0.75}
            >
              {/* Avatar */}
              <View style={ms.avatarWrap}>
                <View style={[ms.avatar, isFournisseur && { backgroundColor: '#f4ecf7' }]}>
                  <Ionicons
                    name={isFournisseur ? 'business-outline' : 'person'}
                    size={20}
                    color={isFournisseur ? '#9b59b6' : COLORS.primary}
                  />
                </View>
                {isOnline && <View style={ms.onlineDot} />}
              </View>

              {/* Contenu */}
              <View style={ms.convContent}>
                <View style={ms.convTop}>
                  <Text style={ms.convNom} numberOfLines={1}>{nom}</Text>
                  {item.dernier_message?.created_at && (
                    <Text style={ms.convTime}>
                      {formatDateTime(item.dernier_message.created_at)}
                    </Text>
                  )}
                </View>
                <View style={ms.convBottom}>
                  <Text style={[ms.convPreview, item.non_lus > 0 && ms.convPreviewBold]} numberOfLines={1}>
                    {item.dernier_message?.contenu ?? 'Aucun message'}
                  </Text>
                  {item.non_lus > 0 && (
                    <View style={ms.unreadBadge}>
                      <Text style={ms.unreadText}>{item.non_lus > 9 ? '9+' : item.non_lus}</Text>
                    </View>
                  )}
                </View>
                {isFournisseur && (
                  <View style={ms.fournisseurTag}>
                    <Ionicons name="mail-outline" size={10} color="#9b59b6" />
                    <Text style={ms.fournisseurTagText}>Fournisseur · Email envoyé automatiquement</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Modal nouvelle conversation */}
      <Modal visible={showNewModal} animationType="slide" transparent>
        <View style={ms.modalOverlay}>
          <View style={ms.modalBox}>
            <View style={ms.modalHeader}>
              <Text style={ms.modalTitle}>Nouvelle conversation</Text>
              <TouchableOpacity onPress={() => setShowNewModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {/* Onglets */}
            <View style={ms.tabBar}>
              <TouchableOpacity
                style={[ms.tab, newTab === 'employe' && ms.tabActive]}
                onPress={() => setNewTab('employe')}
              >
                <Ionicons name="people" size={16} color={newTab === 'employe' ? COLORS.primary : COLORS.gray} />
                <Text style={[ms.tabText, newTab === 'employe' && ms.tabTextActive]}>Employés</Text>
              </TouchableOpacity>
              {(role === ROLES.PROPRIETAIRE || role === ROLES.ADMIN || role === 'gestionnaire_stock') && (
                <TouchableOpacity
                  style={[ms.tab, newTab === 'fournisseur' && ms.tabActive]}
                  onPress={() => setNewTab('fournisseur')}
                >
                  <Ionicons name="business-outline" size={16} color={newTab === 'fournisseur' ? '#9b59b6' : COLORS.gray} />
                  <Text style={[ms.tabText, newTab === 'fournisseur' && { color: '#9b59b6', fontWeight: '700' }]}>
                    Fournisseurs
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
              {newTab === 'employe' && (
                employes.length === 0
                  ? <Text style={ms.emptyModal}>Aucun employé disponible</Text>
                  : employes.map(emp => (
                    <TouchableOpacity
                      key={emp.id}
                      style={ms.contactItem}
                      onPress={() => demarrerConversation(emp.id, emp.nom)}
                    >
                      <View style={ms.contactAvatar}>
                        <Text style={ms.contactAvatarText}>{emp.nom.charAt(0).toUpperCase()}</Text>
                        {emp.online && <View style={ms.onlineDotSmall} />}
                      </View>
                      <View style={ms.contactInfo}>
                        <Text style={ms.contactNom}>{emp.nom}</Text>
                        <View style={ms.contactRoleRow}>
                          <Text style={ms.contactRole}>{emp.role ?? 'Employé'}</Text>
                          {emp.online && <Text style={ms.onlineText}>● en ligne</Text>}
                        </View>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={COLORS.gray} />
                    </TouchableOpacity>
                  ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const ms = StyleSheet.create({
  container:       { flex: 1, backgroundColor: COLORS.background },
  centered:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 55, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title:           { fontSize: 22, fontWeight: 'bold', color: COLORS.secondary },
  subtitle:        { fontSize: 12, color: COLORS.primary, marginTop: 2 },
  addBtn:          { backgroundColor: COLORS.primary, width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  convCard:        { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6, borderRadius: 12, padding: 12, elevation: 1, marginTop: 4, gap: 12 },
  avatarWrap:      { position: 'relative' },
  avatar:          { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  onlineDot:       { position: 'absolute', bottom: 2, right: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: '#2ecc71', borderWidth: 2, borderColor: '#fff' },
  onlineDotSmall:  { position: 'absolute', bottom: 0, right: 0, width: 10, height: 10, borderRadius: 5, backgroundColor: '#2ecc71', borderWidth: 1.5, borderColor: '#fff' },
  convContent:     { flex: 1 },
  convTop:         { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  convNom:         { fontSize: 15, fontWeight: '600', color: COLORS.secondary, flex: 1 },
  convTime:        { fontSize: 11, color: COLORS.gray },
  convBottom:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  convPreview:     { fontSize: 13, color: COLORS.gray, flex: 1 },
  convPreviewBold: { color: COLORS.secondary, fontWeight: '600' },
  unreadBadge:     { backgroundColor: COLORS.primary, borderRadius: 10, minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5, marginLeft: 6 },
  unreadText:      { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  fournisseurTag:  { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  fournisseurTagText:{ fontSize: 10, color: '#9b59b6' },
  // Modal
  modalOverlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox:        { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36, maxHeight: '75%' },
  modalHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle:      { fontSize: 18, fontWeight: '700', color: COLORS.secondary },
  tabBar:          { flexDirection: 'row', borderRadius: 10, backgroundColor: COLORS.grayLight, padding: 3, marginBottom: 14 },
  tab:             { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8, borderRadius: 8 },
  tabActive:       { backgroundColor: '#fff', elevation: 2 },
  tabText:         { fontSize: 13, color: COLORS.gray },
  tabTextActive:   { color: COLORS.primary, fontWeight: '700' },
  emptyModal:      { textAlign: 'center', color: COLORS.gray, padding: 20, fontSize: 14 },
  contactItem:     { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.grayLight },
  contactAvatar:   { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  contactAvatarText:{ fontSize: 18, fontWeight: 'bold', color: COLORS.primary },
  contactInfo:     { flex: 1 },
  contactNom:      { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  contactRoleRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  contactRole:     { fontSize: 12, color: COLORS.gray },
  onlineText:      { fontSize: 11, color: '#2ecc71', fontWeight: '600' },
});