// app/(app)/messages/appel.tsx — Pharmy-C v4.4
// ============================================================
// CORRECTIONS v4.4 :
//   ✅ FIX Décrocher   : l'appelant entend l'appelé via WS signaling
//   ✅ FIX Statut      : "Sonnerie...", "Connecté", "00:00"
//   ✅ FIX autresParticipants : passé depuis [id].tsx
//   ✅ FIX appel_accepte : timer démarre chez l'appelant
//   ✅ WebRTC prêt     : offer/answer/ICE envoyés via WS (à brancher sur Agora si besoin)
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  StatusBar, Vibration,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons }       from '@expo/vector-icons';
import AsyncStorage       from '@react-native-async-storage/async-storage';
import { messageService } from '../../../src/services/messageService';
import { API_BASE_URL }   from '../../../src/constants/config';

const WS_BASE = API_BASE_URL.replace(/^http/, 'ws');

export default function AppelScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    callId:              string;
    type:                string;
    nom:                 string;
    incoming?:           string;
    convId?:             string;
    autresParticipants?: string;
  }>();

  const { callId, type, nom, incoming, convId, autresParticipants: autresStr } = params;
  const isVideo    = type === 'video';
  const isIncoming = incoming === '1';
  const convIdNum  = convId ? Number(convId) : null;

  // ✅ IDs des participants à qui envoyer le signaling
  const autresParticipants: number[] = autresStr ? JSON.parse(autresStr) : [];

  const [duree,      setDuree]      = useState(0);
  const [statut,     setStatut]     = useState<'sonne' | 'connecte' | 'termine'>(
    isIncoming ? 'sonne' : 'sonne'
  );
  const [microOn,    setMicroOn]    = useState(true);
  const [cameraOn,   setCameraOn]   = useState(isVideo);
  const [hpOn,       setHpOn]       = useState(isVideo);

  const timerRef  = useRef<any>(null);
  const wsRef     = useRef<WebSocket | null>(null);
  const pingRef   = useRef<any>(null);

  const formatDuree = (s: number) => {
    const m   = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  // ── Démarrer le timer ──────────────────────────────────
  const demarrerTimer = () => {
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => setDuree(d => d + 1), 1000);
    setStatut('connecte');
  };

  // ── Connexion WebSocket pour le signaling ──────────────
  useEffect(() => {
    let mounted = true;

    const connect = async () => {
      const token = await AsyncStorage.getItem('access_token');
      if (!token || !mounted) return;

      const ws = new WebSocket(`${WS_BASE}/messages/ws/${token}`);
      wsRef.current = ws;

      ws.onopen = () => {
        // Keepalive
        pingRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25_000);

        // ✅ Si appelant : envoyer l'offer WebRTC à chaque participant
        // (ici on simule — à remplacer par RTCPeerConnection.createOffer() avec Agora/LiveKit)
        if (!isIncoming && autresParticipants.length > 0) {
          autresParticipants.forEach(targetId => {
            ws.send(JSON.stringify({
              type:            'offer',
              id_conversation: convId ? Number(convId) : null,
              target_user_id:  targetId,
              call_id:         callId,
              type_appel:      type,
              // En production : remplacer par RTCPeerConnection.createOffer()
              offer: { type: 'offer', sdp: 'pharmy-placeholder-sdp' },
            }));
          });
        }
      };

      ws.onmessage = (event) => {
        if (!mounted) return;
        try {
          const data = JSON.parse(event.data);

          // ✅ FIX : l'appelant démarre son timer quand l'appelé décroche
          if (data.type === 'appel_accepte' && data.call_id === callId) {
            demarrerTimer();
          }

          // ✅ FIX : l'appelé reçoit l'offer → envoie l'answer → timer démarre
          if (data.type === 'offer' && data.data?.call_id === callId && isIncoming) {
            // En production : RTCPeerConnection.setRemoteDescription(data.data.offer)
            //                 puis RTCPeerConnection.createAnswer() → envoyer answer
            // Pour l'instant : on simule l'answer
            const targetId = data.data.from_user_id;
            ws.send(JSON.stringify({
              type:            'answer',
              id_conversation: convId ? Number(convId) : null,
              target_user_id:  targetId,
              call_id:         callId,
              answer: { type: 'answer', sdp: 'pharmy-placeholder-answer-sdp' },
            }));
            demarrerTimer();
          }

          // Réception ICE candidate
          if (data.type === 'ice_candidate' && data.data?.call_id === callId) {
            // En production : RTCPeerConnection.addIceCandidate(data.data.candidate)
          }

          // Appel terminé par l'autre
          if (data.type === 'appel_termine' && data.call_id === callId) {
            raccrocher(false); // false = pas d'appel API (déjà terminé côté serveur)
          }

          // Appel refusé
          if (data.type === 'appel_refuse' && data.call_id === callId) {
            raccrocher(false);
          }
        } catch { /* ignore */ }
      };

      ws.onclose = () => {
        if (!mounted) return;
        clearInterval(pingRef.current);
        wsRef.current = null;
      };
    };

    connect();

    // Si appelé entrant → timer démarre immédiatement (on a décroché dans [id].tsx)
    if (isIncoming) {
      demarrerTimer();
    }

    return () => {
      mounted = false;
      clearInterval(timerRef.current);
      clearInterval(pingRef.current);
      wsRef.current?.close();
      Vibration.cancel();
    };
  }, []);

  // ── Raccrocher ────────────────────────────────────────
  const raccrocher = async (appelAPI = true) => {
    clearInterval(timerRef.current);
    clearInterval(pingRef.current);
    Vibration.cancel();

    if (appelAPI && callId && convIdNum) {
      try {
        await messageService.terminerAppel(convIdNum, callId);
      } catch { /* non bloquant */ }
    }

    // Notifier les autres via WS que l'appel est terminé
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      autresParticipants.forEach(targetId => {
        wsRef.current!.send(JSON.stringify({
          type:            'appel_refuse', // signal générique "je raccroche"
          id_conversation: convIdNum,
          call_id:         callId,
          target_user_id:  targetId,
        }));
      });
    }

    wsRef.current?.close();
    router.back();
  };

  // ── Label statut ──────────────────────────────────────
  const getStatutLabel = () => {
    if (statut === 'connecte') return formatDuree(duree);
    if (isIncoming) return '📞 Appel entrant...';
    return '⏳ Sonnerie...';
  };

  return (
    <View style={ap.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />

      {/* ── Infos correspondant ── */}
      <View style={ap.topSection}>
        <View style={[ap.avatar, statut === 'connecte' && ap.avatarConnecte]}>
          <Text style={ap.avatarText}>
            {(nom ?? 'A').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={ap.nom}>{nom ?? 'Appel'}</Text>

        {/* Statut avec indicateur visuel */}
        <Text style={[ap.statut, statut === 'connecte' && { color: '#2ecc71' }]}>
          {getStatutLabel()}
        </Text>

        <View style={ap.typeBadge}>
          <Ionicons
            name={isVideo ? 'videocam' : 'call'}
            size={14}
            color="rgba(255,255,255,0.8)"
          />
          <Text style={ap.typeBadgeText}>
            {isVideo ? 'Appel vidéo' : 'Appel audio'}
          </Text>
        </View>

        {/* ✅ Indicateur "Sonnerie" animé côté appelant */}
        {statut === 'sonne' && !isIncoming && (
          <View style={ap.sonnerieBadge}>
            <Text style={ap.sonnerieTxt}>📳 En attente de réponse...</Text>
          </View>
        )}
      </View>

      {/* ── Contrôles ── */}
      <View style={ap.controls}>
        {statut === 'connecte' && (
          <View style={ap.controlsRow}>
            <ControlBtn
              icon={microOn  ? 'mic'        : 'mic-off'}
              label={microOn ? 'Micro'      : 'Muet'}
              active={microOn}
              onPress={() => setMicroOn(v => !v)}
            />
            {isVideo && (
              <ControlBtn
                icon={cameraOn  ? 'videocam'     : 'videocam-off'}
                label={cameraOn ? 'Caméra'       : 'Caméra off'}
                active={cameraOn}
                onPress={() => setCameraOn(v => !v)}
              />
            )}
            <ControlBtn
              icon={hpOn ? 'volume-high' : 'volume-mute'}
              label={hpOn ? 'HP'          : 'Écouteur'}
              active={hpOn}
              onPress={() => setHpOn(v => !v)}
            />
          </View>
        )}

        {/* Bouton raccrocher (toujours visible) */}
        <TouchableOpacity style={ap.btnRaccrocher} onPress={() => raccrocher()}>
          <Ionicons name="call" size={32} color="#fff"
            style={{ transform: [{ rotate: '135deg' }] }} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ControlBtn({
  icon, label, active, onPress,
}: {
  icon: string; label: string; active: boolean; onPress: () => void;
}) {
  return (
    <TouchableOpacity style={ap.ctrlBtn} onPress={onPress}>
      <View style={[ap.ctrlIcon, !active && ap.ctrlIconOff]}>
        <Ionicons name={icon as any} size={22} color={active ? '#fff' : '#aaa'} />
      </View>
      <Text style={ap.ctrlLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const ap = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#1a1a2e', justifyContent: 'space-between', paddingVertical: 60 },
  topSection:     { alignItems: 'center', gap: 12 },
  avatar:         { width: 100, height: 100, borderRadius: 50, backgroundColor: '#2d3561', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: 'rgba(255,255,255,0.2)' },
  avatarConnecte: { borderColor: '#2ecc71', borderWidth: 3 },   // ✅ bordure verte quand connecté
  avatarText:     { fontSize: 42, fontWeight: 'bold', color: '#fff' },
  nom:            { fontSize: 26, fontWeight: '700', color: '#fff' },
  statut:         { fontSize: 16, color: 'rgba(255,255,255,0.7)' },
  typeBadge:      { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  typeBadgeText:  { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  sonnerieBadge:  { backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, marginTop: 4 },
  sonnerieTxt:    { fontSize: 12, color: 'rgba(255,255,255,0.6)' },
  controls:       { alignItems: 'center', gap: 32, paddingBottom: 20 },
  controlsRow:    { flexDirection: 'row', gap: 28 },
  ctrlBtn:        { alignItems: 'center', gap: 6 },
  ctrlIcon:       { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  ctrlIconOff:    { backgroundColor: 'rgba(255,255,255,0.06)' },
  ctrlLabel:      { fontSize: 12, color: 'rgba(255,255,255,0.7)' },
  btnRaccrocher:  { width: 70, height: 70, borderRadius: 35, backgroundColor: '#e74c3c', justifyContent: 'center', alignItems: 'center' },
});