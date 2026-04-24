// src/hooks/useMessages.ts — Pharmy-C v4.9
// ============================================================
// Hook partagé pour la logique messages — utilisé par :
//   - app/(app)/messages/[id].tsx
//   - app/(app)/admin/messages/[id].tsx
//
// FIX v4.9 :
//   ✅ Clés FlatList toujours uniques (pending_ + msg_)
//   ✅ Double message fichier corrigé (WS ne duplique plus)
//   ✅ Message pending remplacé proprement par le vrai
//   ✅ MediaTypeOptions dépréciation corrigée
// ============================================================

import { useState, useEffect, useRef, useCallback } from 'react';
import { Alert, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { messageService } from '../services/messageService';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../constants/config';

const WS_BASE = API_BASE_URL.replace(/^http/, 'ws');

export interface CallState {
  actif:              boolean;
  callId:             string | null;
  channel:            string | null;
  type:               'video' | 'audio' | null;
  entrant:            boolean;
  nom:                string;
  connecte:           boolean;
  autresParticipants: number[];
}

const EMPTY_CALL: CallState = {
  actif: false, callId: null, channel: null, type: null,
  entrant: false, nom: '', connecte: false, autresParticipants: [],
};

// ── Génère une clé FlatList unique et stable ─────────────────
export function msgKey(item: any, index: number): string {
  if (item._pending) return `${item.id}_${index}`;
  return `msg_${item.id}`;
}

// ── Ajoute un message en évitant les doublons ────────────────
function addMessage(prev: any[], msg: any): any[] {
  // Déjà présent comme message réel → ignorer
  if (prev.find(m => !m._pending && m.id === msg.id)) return prev;
  // Remplacer le pending qui a le même contenu/fichier
  const pendingIdx = prev.findIndex(
    m => m._pending && (
      (msg.contenu && msg.contenu !== '📎 Fichier' && m.contenu === msg.contenu) ||
      (msg.fichier_url && m._fichier_uri)  // ← pending fichier
    )
  );
  if (pendingIdx !== -1) {
    const next = [...prev];
    next[pendingIdx] = { ...msg, _pending: false };
    return next;
  }
  return [...prev, msg];
}

export function useMessages(convId: number | null) {
  const { user } = useAuth();

  const [messages,    setMessages]    = useState<any[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [typing,      setTyping]      = useState(false);
  const [callState,   setCallState]   = useState<CallState>(EMPTY_CALL);

  const wsRef         = useRef<WebSocket | null>(null);
  const typingTimer   = useRef<any>(null);
  const myTypingTimer = useRef<any>(null);
  const pingTimer     = useRef<any>(null);
  const callStateRef  = useRef(callState);
  useEffect(() => { callStateRef.current = callState; }, [callState]);

  // ── WebSocket ──────────────────────────────────────────────
  useEffect(() => {
    if (!convId) return;
    let ws: WebSocket | null = null;
    let reconnect: any = null;
    let mounted = true;

    const connect = async () => {
      if (!mounted) return;
      const token = await AsyncStorage.getItem('access_token');
      if (!token) return;

      ws = new WebSocket(`${WS_BASE}/messages/ws/${token}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mounted) return;
        setWsConnected(true);
        pingTimer.current = setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN)
            ws.send(JSON.stringify({ type: 'ping' }));
        }, 25_000);
      };

      ws.onmessage = (e) => {
        if (!mounted) return;
        try { handleWs(JSON.parse(e.data)); } catch {}
      };

      ws.onclose = () => {
        if (!mounted) return;
        setWsConnected(false);
        clearInterval(pingTimer.current);
        wsRef.current = null;
        reconnect = setTimeout(connect, 3000);
      };

      ws.onerror = () => { if (mounted) setWsConnected(false); };
    };

    connect();
    return () => {
      mounted = false;
      clearInterval(pingTimer.current);
      clearTimeout(reconnect);
      clearTimeout(typingTimer.current);
      clearTimeout(myTypingTimer.current);
      ws?.close();
    };
  }, [convId, user?.id]);

  // ── Gestionnaire WS ────────────────────────────────────────
  const handleWs = useCallback((data: any) => {
    const { type } = data;

    if (type === 'message' && Number(data.data?.id_conversation) === Number(convId)) {
      setMessages(prev => addMessage(prev, data.data));
    }

    if (type === 'typing'
        && Number(data.id_conversation) === Number(convId)
        && data.user_id !== user?.id) {
      setTyping(true);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 3000);
    }

    if (type === 'appel_entrant') {
      Vibration.vibrate([0, 500, 200, 500, 200, 500]);
      setCallState(prev => ({
        ...prev, actif: true,
        callId:             data.call_id,
        channel:            data.channel ?? data.call_id,
        type:               data.type_appel,
        entrant:            true,
        nom:                data.expediteur_nom ?? 'Appel entrant',
        connecte:           false,
        autresParticipants: [data.expediteur_id],
      }));
    }
    if (type === 'appel_accepte' && data.call_id === callStateRef.current.callId) {
      setCallState(p => ({ ...p, connecte: true, entrant: false }));
    }
    if (type === 'appel_refuse' && data.call_id === callStateRef.current.callId) {
      Vibration.cancel();
      setCallState(EMPTY_CALL);
      Alert.alert('Appel refusé', "L'autre personne a refusé l'appel");
    }
    if (type === 'appel_termine' && data.call_id === callStateRef.current.callId) {
      Vibration.cancel();
      setCallState(EMPTY_CALL);
    }
    if (type === 'appel_connecte' && data.call_id === callStateRef.current.callId) {
      setCallState(p => ({ ...p, connecte: true }));
    }
  }, [convId, user?.id]);

  // ── Envoyer texte ──────────────────────────────────────────
  const envoyerTexte = useCallback(async (
    txt: string,
    onOptimistic?: (msg: any) => void,
  ) => {
    if (!txt.trim() || !convId) return;

    const tempId  = `pending_${Date.now()}`;
    const tempMsg = {
      id: tempId, id_conversation: convId,
      id_expediteur: user?.id, expediteur_nom: user?.nom ?? 'Moi',
      contenu: txt, type_msg: 'texte',
      created_at: new Date().toISOString(), _pending: true,
    };
    setMessages(prev => [...prev, tempMsg]);
    onOptimistic?.(tempMsg);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'message', id_conversation: convId, contenu: txt,
      }));
    } else {
      try {
        const res     = await messageService.envoyerMessage(convId, txt);
        const msgData = ((res as any)?.data ?? res)?.message;
        setMessages(prev =>
          prev.map(m => m.id === tempId ? { ...(msgData ?? m), _pending: false } : m)
        );
      } catch {
        setMessages(prev => prev.filter(m => m.id !== tempId));
        throw new Error("Impossible d'envoyer le message");
      }
    }
  }, [convId, user]);

  // ── Envoyer fichier ────────────────────────────────────────
  const envoyerFichier = useCallback(async (
    uri: string, name: string, mimeType: 'image/jpeg' | 'application/pdf',
  ) => {
    if (!convId) return;

    // ✅ FIX : message pending local AVANT l'upload
    //          le WS va broadcaster ce message → addMessage() remplace le pending
    //          → plus de doublon
    const tempId  = `pending_file_${Date.now()}`;
    const tempMsg = {
      id: tempId, id_conversation: convId,
      id_expediteur: user?.id, expediteur_nom: user?.nom ?? 'Moi',
      contenu: '📎 Fichier', type_msg: mimeType.includes('pdf') ? 'fichier' : 'image',
      fichier_url: null, _pending: true, _fichier_uri: uri,  // ← marqueur pour addMessage
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempMsg]);

    try {
      const form = new FormData();
      form.append('file', { uri, name, type: mimeType } as any);
      const res     = await messageService.envoyerFichier(convId, form);
      const msgData = ((res as any)?.data ?? res)?.message;

      if (msgData) {
        // ✅ Remplacer le pending par le vrai message
        //    Si le WS arrive avant → addMessage() a déjà remplacé → no-op
        setMessages(prev => {
          if (prev.find(m => !m._pending && m.id === msgData.id)) {
            // WS déjà arrivé → juste supprimer le pending résiduel
            return prev.filter(m => m.id !== tempId);
          }
          // WS pas encore arrivé → remplacer le pending
          return prev.map(m => m.id === tempId ? { ...msgData, _pending: false } : m);
        });
      }
    } catch {
      setMessages(prev => prev.filter(m => m.id !== tempId));
      throw new Error("Impossible d'envoyer le fichier");
    }
  }, [convId, user]);

  // ── Typing indicator ───────────────────────────────────────
  const sendTyping = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN && !myTypingTimer.current) {
      wsRef.current.send(JSON.stringify({ type: 'typing', id_conversation: convId }));
      myTypingTimer.current = setTimeout(() => { myTypingTimer.current = null; }, 2000);
    }
  }, [convId]);

  // ── Appel ──────────────────────────────────────────────────
  const accepterAppel = useCallback(() => {
    Vibration.cancel();
    const cs = callStateRef.current;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      cs.autresParticipants.forEach(targetId => {
        wsRef.current!.send(JSON.stringify({
          type: 'appel_accepte', id_conversation: convId,
          call_id: cs.callId, target_user_id: targetId,
        }));
      });
    }
    setCallState(p => ({ ...p, entrant: false }));
    return cs;
  }, [convId]);

  const refuserAppel = useCallback(() => {
    const cs = callStateRef.current;
    if (cs.callId && convId) {
      messageService.terminerAppel(Number(convId), cs.callId).catch(() => {});
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        cs.autresParticipants.forEach(targetId => {
          wsRef.current!.send(JSON.stringify({
            type: 'appel_refuse', id_conversation: convId,
            call_id: cs.callId, target_user_id: targetId,
          }));
        });
      }
    }
    Vibration.cancel();
    setCallState(EMPTY_CALL);
  }, [convId]);

  return {
    messages, setMessages,
    wsConnected, wsRef,
    typing, sendTyping,
    callState, setCallState, callStateRef,
    accepterAppel, refuserAppel,
    envoyerTexte, envoyerFichier,
  };
}

// ── Sélecteur de fichier partagé ──────────────────────────────
export async function choisirFichier(source: 'camera' | 'galerie' | 'document'): Promise<{
  uri: string; name: string; type: 'image' | 'pdf';
} | null> {
  try {
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { Alert.alert('Permission refusée', 'Autorisez la caméra'); return null; }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      if (!res.canceled && res.assets[0]) {
        return { uri: res.assets[0].uri, name: res.assets[0].fileName ?? 'photo.jpg', type: 'image' };
      }
    } else if (source === 'galerie') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert('Permission refusée', 'Autorisez la galerie'); return null; }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'] as any,   // ✅ FIX dépréciation MediaTypeOptions
        quality: 0.8,
      });
      if (!res.canceled && res.assets[0]) {
        return { uri: res.assets[0].uri, name: res.assets[0].fileName ?? 'image.jpg', type: 'image' };
      }
    } else {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'], copyToCacheDirectory: true,
      });
      if (!res.canceled && res.assets?.[0]) {
        const a = res.assets[0];
        return { uri: a.uri, name: a.name, type: a.mimeType?.includes('pdf') ? 'pdf' : 'image' };
      }
    }
  } catch (e: any) {
    Alert.alert('Erreur', e.message ?? 'Impossible de sélectionner');
  }
  return null;
}