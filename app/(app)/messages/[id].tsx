// app/(app)/messages/[id].tsx — Pharmy-C v4.9
// ============================================================
// FIX v4.9 :
//   ✅ Double image corrigé (pending remplacé par WS proprement)
//   ✅ Clés FlatList toujours uniques via msgKey()
//   ✅ MediaTypeOptions dépréciation corrigée
//   ✅ Logique extraite dans useMessages hook
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, ActivityIndicator, Alert, KeyboardAvoidingView,
  Platform, Image, Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons }       from '@expo/vector-icons';
import { messageService } from '../../../src/services/messageService';
import { COLORS }         from '../../../src/constants/colors';
import { useAuth }        from '../../../src/context/AuthContext';
import { parseId }        from '../../../src/utils/parseId';
import { API_BASE_URL }   from '../../../src/constants/config';
import { useMessages, msgKey, choisirFichier } from '../../../src/hooks/useMessages';
import { useNavigationHistory } from '@/src/context/NavigationHistoryContext';

function normaliserDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  let str = s;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str) && !str.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(str)) str = str + 'Z';
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}
function formatHeure(dateStr?: string | null): string {
  if (!dateStr) return '';
  let str = dateStr;
  // Ajouter Z si absent (format ISO sans timezone)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str) && !str.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(str)) {
    str = str + 'Z';
  }
  const d = new Date(str);
  if (isNaN(d.getTime())) return '';
  // 🔥 Afficher l’heure UTC (pas de conversion locale)
  return d.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC'
  });
}
export default function ChatScreen() {
  const router   = useRouter();
  const history  = useNavigationHistory();
  const { id }   = useLocalSearchParams<{ id: string }>();
  const convId   = parseId(id);
  const { user } = useAuth();

  const [conversation, setConversation] = useState<any>(null);
  const [loading,      setLoading]      = useState(true);
  const [contenu,      setContenu]      = useState('');
  const [sending,      setSending]      = useState(false);
  const [showAttach,   setShowAttach]   = useState(false);
  const [previewUri,   setPreviewUri]   = useState<string | null>(null);
  const [previewName,  setPreviewName]  = useState<string | null>(null);
  const [previewType,  setPreviewType]  = useState<'image' | 'pdf' | null>(null);

  const flatListRef = useRef<FlatList>(null);

  // ✅ Hook partagé — toute la logique WS/messages/appel
  const {
    messages, setMessages,
    wsConnected, wsRef,
    typing, sendTyping,
    callState, accepterAppel, refuserAppel,
    envoyerTexte, envoyerFichier,
  } = useMessages(convId);

  // ── Chargement ───────────────────────────────────────────
  useEffect(() => {
    if (!convId) { history.goBack(); return; }
    messageService.getConversation(convId, { limit: 100 })
      .then((res: any) => {
        const data = (res as any)?.data ?? res;
        setConversation(data);
        setMessages(data.messages ?? []);
      })
      .catch(() => { Alert.alert('Erreur', 'Impossible de charger'); history.goBack(); })
      .finally(() => setLoading(false));
  }, [convId]);

  // ── Scroll auto ──────────────────────────────────────────
  useEffect(() => {
    if (messages.length > 0)
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages.length]);

  // ── Envoyer texte ────────────────────────────────────────
  const envoyer = async () => {
    const txt = contenu.trim();
    if (!txt) return;
    setContenu('');
    setSending(true);
    try {
      await envoyerTexte(txt);
    } catch (e: any) {
      Alert.alert('Erreur', e.message);
      setContenu(txt);
    } finally {
      setSending(false);
    }
  };

  // ── Choisir + envoyer fichier ────────────────────────────
  const handleChoisirFichier = async (source: 'camera' | 'galerie' | 'document') => {
    setShowAttach(false);
    const fichier = await choisirFichier(source);
    if (fichier) {
      setPreviewUri(fichier.uri);
      setPreviewName(fichier.name);
      setPreviewType(fichier.type);
    }
  };

  const handleEnvoyerFichier = async () => {
    if (!previewUri || !previewName) return;
    setSending(true);
    try {
      await envoyerFichier(
        previewUri, previewName,
        previewType === 'pdf' ? 'application/pdf' : 'image/jpeg',
      );
      setPreviewUri(null); setPreviewName(null); setPreviewType(null);
    } catch (e: any) {
      Alert.alert('Erreur', e.message);
    } finally {
      setSending(false);
    }
  };

  // ── Appel ────────────────────────────────────────────────
  const lancerAppel = async (type: 'video' | 'audio') => {
    if (!convId) return;
    try {
      const res  = await messageService.demarrerAppel(convId, type);
      const data = (res as any)?.data ?? res;
      history.push({
        pathname: '/(app)/messages/appel',
        params: {
          callId: data.call_id, channel: data.channel ?? data.call_id,
          type, nom: getTitre(), convId: String(convId),
          autresParticipants: JSON.stringify(data.autres_participants ?? []),
        },
      } as any);
    } catch {
      Alert.alert('Erreur', "Impossible de lancer l'appel");
    }
  };

  const handleAccepterAppel = () => {
    const cs = accepterAppel();
    history.push({
      pathname: '/(app)/messages/appel',
      params: {
        callId: cs.callId!, channel: cs.channel ?? cs.callId!,
        type: cs.type!, nom: cs.nom, incoming: '1', convId: String(convId),
        autresParticipants: JSON.stringify(cs.autresParticipants),
      },
    } as any);
  };

  const getTitre = () => {
    if (!conversation) return 'Chat';
    if (conversation.fournisseur) return conversation.fournisseur.nom;
    const autre = conversation.participants?.find((p: any) => p.id !== user?.id);
    return autre?.nom ?? conversation.sujet ?? 'Conversation';
  };

  const getSubtitle = () => {
    if (typing) return '⌨️ en train d\'écrire...';
    if (conversation?.type_conv === 'fournisseur') return '✉️ email envoyé automatiquement';
    const autre = conversation?.participants?.find((p: any) => p.id !== user?.id);
    if (autre?.online) return '● En ligne';
    return autre?.role ?? '';
  };

  if (loading) return (
    <View style={cs.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  return (
    <KeyboardAvoidingView style={cs.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>

      {/* ── Bannière appel entrant ── */}
      {callState.actif && callState.entrant && (
        <View style={cs.callBanner}>
          <View style={cs.callBannerLeft}>
            <View style={cs.callBannerIconWrap}>
              <Ionicons name={callState.type === 'video' ? 'videocam' : 'call'} size={20} color="#fff" />
            </View>
            <View>
              <Text style={cs.callBannerNom}>{callState.nom}</Text>
              <Text style={cs.callBannerSub}>Appel {callState.type === 'video' ? 'vidéo' : 'audio'} entrant...</Text>
            </View>
          </View>
          <View style={cs.callBannerBtns}>
            <TouchableOpacity style={cs.callRefuse} onPress={refuserAppel}>
              <Ionicons name="call" size={18} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
            </TouchableOpacity>
            <TouchableOpacity style={cs.callAccept} onPress={handleAccepterAppel}>
              <Ionicons name={callState.type === 'video' ? 'videocam' : 'call'} size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Bannière sonnerie ── */}
      {callState.actif && !callState.entrant && !callState.connecte && (
        <View style={[cs.callBanner, { backgroundColor: '#2d6a4f' }]}>
          <View style={cs.callBannerLeft}>
            <ActivityIndicator color="#fff" size="small" />
            <View style={{ marginLeft: 10 }}>
              <Text style={cs.callBannerNom}>{callState.nom}</Text>
              <Text style={cs.callBannerSub}>Sonnerie en cours...</Text>
            </View>
          </View>
          <TouchableOpacity style={cs.callRefuse} onPress={refuserAppel}>
            <Ionicons name="call" size={18} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
          </TouchableOpacity>
        </View>
      )}

      {/* ── Header ── */}
      <View style={cs.header}>
        <TouchableOpacity onPress={() => history.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
        </TouchableOpacity>
        <View style={cs.headerInfo}>
          <Text style={cs.headerNom} numberOfLines={1}>{getTitre()}</Text>
          <Text style={[cs.headerSub, typing && { color: COLORS.primary }, getSubtitle().startsWith('●') && { color: '#2ecc71' }]}>
            {getSubtitle()}
          </Text>
        </View>
        <View style={cs.headerRight}>
          <TouchableOpacity style={cs.callIconBtn} onPress={() => lancerAppel('audio')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="call-outline" size={20} color={COLORS.secondary} />
          </TouchableOpacity>
          <TouchableOpacity style={cs.callIconBtn} onPress={() => lancerAppel('video')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="videocam-outline" size={22} color={COLORS.secondary} />
          </TouchableOpacity>
          <View style={[cs.wsIndicator, { backgroundColor: wsConnected ? '#2ecc71' : COLORS.grayLight }]} />
        </View>
      </View>

      {/* ── Messages ── */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item, index) => msgKey(item, index)}   // ✅ clés uniques
        contentContainerStyle={cs.msgList}
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View style={cs.emptyWrap}>
            <Ionicons name="chatbubbles-outline" size={52} color={COLORS.grayLight} />
            <Text style={cs.emptyText}>Aucun message — démarrez la conversation !</Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const isMine    = item.id_expediteur === user?.id;
          const prev      = messages[index - 1];
          const showNom   = !isMine && prev?.id_expediteur !== item.id_expediteur;
          const isSysteme = item.type_msg === 'systeme';
          const isImage   = !!item.fichier_url && (item.fichier_url?.match(/\.(jpg|jpeg|png|webp|gif)/i) || item.type_msg === 'image');
          const isPdf     = !!item.fichier_url && (item.fichier_url?.match(/\.pdf$/i) || item.type_msg === 'pdf');

          if (isSysteme) return (
            <View style={cs.systemMsgWrap}>
              <View style={cs.systemMsgLine} />
              <Text style={cs.systemMsgText}>{item.contenu}</Text>
              <View style={cs.systemMsgLine} />
            </View>
          );

          return (
            <View style={[cs.msgWrap, isMine ? cs.msgRight : cs.msgLeft]}>
              {showNom && !isMine && <Text style={cs.senderNom}>{item.expediteur_nom}</Text>}
              <View style={[cs.bubble, isMine ? cs.bubbleMine : cs.bubbleOther, item._pending && { opacity: 0.6 }]}>
                {/* ✅ Préview locale pendant upload */}
                {item._pending && item._fichier_uri && (
                  <Image source={{ uri: item._fichier_uri }} style={cs.msgImage} resizeMode="cover" />
                )}
                {isImage && !item._pending && (
                  <TouchableOpacity onPress={() => Linking.openURL(`${API_BASE_URL}${item.fichier_url}`)}>
                    <Image source={{ uri: `${API_BASE_URL}${item.fichier_url}` }} style={cs.msgImage} resizeMode="cover" />
                  </TouchableOpacity>
                )}
                {isPdf && (
                  <TouchableOpacity style={cs.pdfRow} onPress={() => Linking.openURL(`${API_BASE_URL}${item.fichier_url}`)}>
                    <View style={cs.pdfIconBox}><Ionicons name="document" size={24} color={COLORS.danger} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={[cs.pdfNom, isMine && { color: '#fff' }]} numberOfLines={1}>
                        {item.fichier_url?.split('/').pop() ?? 'Document PDF'}
                      </Text>
                      <Text style={cs.pdfSub}>Appuyer pour ouvrir</Text>
                    </View>
                    <Ionicons name="download-outline" size={18} color={isMine ? 'rgba(255,255,255,0.8)' : COLORS.gray} />
                  </TouchableOpacity>
                )}
                {item.contenu && item.contenu !== '📎 Fichier' && (
                  <Text style={[cs.bubbleText, isMine && { color: '#fff' }]}>{item.contenu}</Text>
                )}
                <Text style={[cs.bubbleTime, isMine && { color: 'rgba(255,255,255,0.65)' }]}>
                  {item.created_at ? formatHeure(item.created_at) : '...'}
                  {isMine && !item._pending && ' ✓'}
                  {item._pending && ' ⏳'}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {/* ── Typing ── */}
      {typing && (
        <View style={cs.typingRow}>
          <View style={cs.typingBubble}><Text style={cs.typingDots}>• • •</Text></View>
          <Text style={cs.typingLabel}>
            {conversation?.participants?.find((p: any) => p.id !== user?.id)?.nom ?? 'L\'autre personne'} écrit...
          </Text>
        </View>
      )}

      {/* ── Preview fichier ── */}
      {previewUri && (
        <View style={cs.previewBar}>
          {previewType === 'image'
            ? <Image source={{ uri: previewUri }} style={cs.previewThumb} />
            : <View style={cs.previewPdfBox}><Ionicons name="document" size={28} color={COLORS.danger} /></View>
          }
          <View style={cs.previewInfo}>
            <Text style={cs.previewNom} numberOfLines={1}>{previewName}</Text>
            <Text style={cs.previewTypeTxt}>{previewType === 'pdf' ? 'Document PDF' : 'Image'}</Text>
          </View>
          <TouchableOpacity onPress={() => { setPreviewUri(null); setPreviewName(null); setPreviewType(null); }} style={cs.previewCancelBtn}>
            <Ionicons name="close-circle" size={22} color={COLORS.danger} />
          </TouchableOpacity>
          <TouchableOpacity style={[cs.previewSendBtn, sending && { opacity: 0.6 }]} onPress={handleEnvoyerFichier} disabled={sending}>
            {sending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={18} color="#fff" />}
          </TouchableOpacity>
        </View>
      )}

      {/* ── Menu pièce jointe ── */}
      {showAttach && (
        <View style={cs.attachMenu}>
          {[
            { icon: 'camera-outline',   label: 'Photo',   action: () => handleChoisirFichier('camera')   },
            { icon: 'image-outline',    label: 'Galerie', action: () => handleChoisirFichier('galerie')  },
            { icon: 'document-outline', label: 'PDF',     action: () => handleChoisirFichier('document') },
          ].map(item => (
            <TouchableOpacity key={item.label} style={cs.attachItem} onPress={item.action}>
              <View style={cs.attachIconBox}><Ionicons name={item.icon as any} size={22} color={COLORS.primary} /></View>
              <Text style={cs.attachLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={cs.attachCancel} onPress={() => setShowAttach(false)}>
            <Text style={cs.attachCancelText}>Annuler</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Barre de saisie ── */}
      <View style={cs.inputBar}>
        <TouchableOpacity style={cs.attachToggleBtn} onPress={() => setShowAttach(v => !v)}>
          <Ionicons name={showAttach ? 'close' : 'attach-outline'} size={22} color={showAttach ? COLORS.danger : COLORS.gray} />
        </TouchableOpacity>
        <TextInput
          style={cs.input} value={contenu}
          onChangeText={txt => { setContenu(txt); sendTyping(); }}
          placeholder="Écrire un message..." placeholderTextColor={COLORS.gray}
          multiline maxLength={2000}
        />
        <TouchableOpacity style={[cs.sendBtn, (!contenu.trim() || sending) && cs.sendBtnOff]} onPress={envoyer} disabled={!contenu.trim() || sending}>
          {sending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={20} color="#fff" />}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const cs = StyleSheet.create({
  container:         { flex: 1, backgroundColor: COLORS.background },
  centered:          { flex: 1, justifyContent: 'center', alignItems: 'center' },
  callBanner:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1a1a2e', paddingHorizontal: 16, paddingVertical: 10, paddingTop: Platform.OS === 'ios' ? 50 : 10 },
  callBannerLeft:    { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  callBannerIconWrap:{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  callBannerNom:     { fontSize: 14, fontWeight: '700', color: '#fff' },
  callBannerSub:     { fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 1 },
  callBannerBtns:    { flexDirection: 'row', gap: 8 },
  callRefuse:        { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.danger, justifyContent: 'center', alignItems: 'center' },
  callAccept:        { width: 40, height: 40, borderRadius: 20, backgroundColor: '#2ecc71', justifyContent: 'center', alignItems: 'center' },
  header:            { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 55, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 10 },
  headerInfo:        { flex: 1 },
  headerNom:         { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  headerSub:         { fontSize: 12, color: COLORS.gray, marginTop: 1 },
  headerRight:       { flexDirection: 'row', alignItems: 'center', gap: 6 },
  callIconBtn:       { padding: 6 },
  wsIndicator:       { width: 8, height: 8, borderRadius: 4, marginLeft: 2 },
  msgList:           { padding: 12, paddingBottom: 8, flexGrow: 1 },
  emptyWrap:         { flex: 1, alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText:         { fontSize: 14, color: COLORS.gray, textAlign: 'center', maxWidth: 260 },
  systemMsgWrap:     { flexDirection: 'row', alignItems: 'center', marginVertical: 10, paddingHorizontal: 10, gap: 8 },
  systemMsgLine:     { flex: 1, height: 1, backgroundColor: COLORS.border },
  systemMsgText:     { fontSize: 11, color: COLORS.gray, textAlign: 'center', paddingHorizontal: 4, flexShrink: 1 },
  msgWrap:           { marginBottom: 4 },
  msgRight:          { alignItems: 'flex-end' },
  msgLeft:           { alignItems: 'flex-start' },
  senderNom:         { fontSize: 11, color: COLORS.gray, marginBottom: 2, marginLeft: 10 },
  bubble:            { maxWidth: '80%', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, overflow: 'hidden' },
  bubbleMine:        { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  bubbleOther:       { backgroundColor: '#fff', borderBottomLeftRadius: 4, elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  bubbleText:        { fontSize: 15, color: COLORS.secondary, lineHeight: 20 },
  bubbleTime:        { fontSize: 10, color: COLORS.gray, marginTop: 3, textAlign: 'right' },
  msgImage:          { width: 220, height: 160, borderRadius: 10, marginBottom: 4 },
  pdfRow:            { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, maxWidth: 240 },
  pdfIconBox:        { width: 40, height: 40, borderRadius: 8, backgroundColor: '#fdedec', justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  pdfNom:            { fontSize: 13, fontWeight: '600', color: COLORS.secondary },
  pdfSub:            { fontSize: 10, color: COLORS.gray, marginTop: 2 },
  typingRow:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6, gap: 8 },
  typingBubble:      { backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, elevation: 1 },
  typingDots:        { fontSize: 16, color: COLORS.gray, letterSpacing: 3 },
  typingLabel:       { fontSize: 11, color: COLORS.gray, fontStyle: 'italic' },
  previewBar:        { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: COLORS.border, padding: 10, gap: 8 },
  previewThumb:      { width: 52, height: 52, borderRadius: 8 },
  previewPdfBox:     { width: 52, height: 52, borderRadius: 8, backgroundColor: '#fdedec', justifyContent: 'center', alignItems: 'center' },
  previewInfo:       { flex: 1 },
  previewNom:        { fontSize: 13, fontWeight: '600', color: COLORS.secondary },
  previewTypeTxt:    { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  previewCancelBtn:  { padding: 4 },
  previewSendBtn:    { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  attachMenu:        { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 12, gap: 16, flexWrap: 'wrap' },
  attachItem:        { alignItems: 'center', gap: 5 },
  attachIconBox:     { width: 52, height: 52, borderRadius: 14, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  attachLabel:       { fontSize: 11, color: COLORS.secondary },
  attachCancel:      { flex: 1, alignItems: 'flex-end', justifyContent: 'center' },
  attachCancelText:  { fontSize: 14, color: COLORS.danger, fontWeight: '600' },
  inputBar:          { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 8, paddingBottom: Platform.OS === 'ios' ? 28 : 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: COLORS.border, gap: 6 },
  attachToggleBtn:   { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  input:             { flex: 1, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, maxHeight: 120, minHeight: 42, color: COLORS.secondary, backgroundColor: COLORS.background },
  sendBtn:           { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  sendBtnOff:        { backgroundColor: COLORS.grayLight },
});