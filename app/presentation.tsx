// app/presentation.tsx — Pharmy-C v4.3
// ============================================================
// Écran de présentation avec :
//   - Affichage du logo réel (assets/images/logo.png)
//   - Thème couleurs fidèle au logo (fond sombre #0A1F14)
//   - Animations entrée fluides (fade + slide + scale)
//   - Fond avec motif décoratif (cercles verts transparents)
//   - Bouton "Commencer" avec dégradé du logo
// ============================================================

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Image,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router }   from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

// ── Couleurs extraites du logo ───────────────────────────────
const C = {
  darkBg:      '#0A1F14',   // fond sombre logo
  darkBgMid:   '#0F2E1C',   // variante intermédiaire
  primary:     '#27AE60',   // vert primaire
  primaryDark: '#1E8449',   // vert foncé
  light:       '#58D68D',   // vert clair brillant
  pastel:      '#D5F5E3',   // vert très pâle
  white:       '#FFFFFF',
  textMuted:   'rgba(255,255,255,0.55)',
};

export default function PresentationScreen() {
  // ── Animations ─────────────────────────────────────────
  const fadeAnim     = useRef(new Animated.Value(0)).current;
  const slideAnim    = useRef(new Animated.Value(40)).current;
  const scaleAnim    = useRef(new Animated.Value(0.85)).current;
  const fadeDelayed  = useRef(new Animated.Value(0)).current;
  const slideFeat    = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    // Logo : fade + scale
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 60, friction: 8, useNativeDriver: true }),
    ]).start();

    // Texte : slide avec délai
    Animated.sequence([
      Animated.delay(300),
      Animated.parallel([
        Animated.timing(fadeDelayed, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(slideAnim,   { toValue: 0, duration: 600, useNativeDriver: true }),
        Animated.timing(slideFeat,   { toValue: 0, duration: 700, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={C.darkBg} />

      {/* ── Cercles décoratifs fond ── */}
      <View style={styles.circle1} />
      <View style={styles.circle2} />
      <View style={styles.circle3} />

      {/* ── Logo + Nom ── */}
      <Animated.View style={[
        styles.logoSection,
        { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
      ]}>
        {/* Anneau lumineux autour du logo */}
        <View style={styles.logoRing}>
          <View style={styles.logoInner}>
            {/*
              Remplacez la ligne ci-dessous par votre logo réel :
              <Image source={require('../assets/images/logo.png')}
                     style={styles.logoImage} resizeMode="contain" />
            */}
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
        </View>

        <Text style={styles.appName}>PharMy-C</Text>
        <Text style={styles.tagline}>Gestion de pharmacie intelligente</Text>
      </Animated.View>

      {/* ── Features ── */}
      <Animated.View style={[
        styles.featuresRow,
        { opacity: fadeDelayed, transform: [{ translateY: slideFeat }] },
      ]}>
        {[
          { icon: 'cube-outline',     label: 'Stock'       },
          { icon: 'cart-outline',     label: 'Ventes'      },
          { icon: 'bar-chart-outline',label: 'Rapports'    },
          { icon: 'cash-outline',     label: 'Finance'     },
        ].map(f => (
          <View key={f.label} style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name={f.icon as any} size={22} color={C.light} />
            </View>
            <Text style={styles.featureLabel}>{f.label}</Text>
          </View>
        ))}
      </Animated.View>

      {/* ── Slogan ── */}
      <Animated.View style={[
        styles.sloganBox,
        { opacity: fadeDelayed, transform: [{ translateY: slideAnim }] },
      ]}>
        <Text style={styles.slogan}>
          Gérez votre pharmacie efficacement,{'\n'}
          de la commande à la vente.
        </Text>
      </Animated.View>

      {/* ── Bouton ── */}
      <Animated.View style={[styles.buttonWrap, { opacity: fadeDelayed }]}>
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => router.push('/login')}
        >
          <LinearGradient
            colors={[C.primary, C.primaryDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Commencer</Text>
            <View style={styles.buttonArrow}>
              <Ionicons name="arrow-forward" size={18} color={C.primary} />
            </View>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => router.push('/inscription')}
          activeOpacity={0.7}
        >
          <Text style={styles.secondaryBtnText}>Créer un compte</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* ── Footer ── */}
      <Text style={styles.footer}>PharMy-C v4.3</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.darkBg,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 56,
    paddingHorizontal: 24,
    overflow: 'hidden',
  },

  // ── Décorations fond ──
  circle1: {
    position: 'absolute',
    top: -80,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 1,
    borderColor: 'rgba(39,174,96,0.15)',
    backgroundColor: 'transparent',
  },
  circle2: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: 'rgba(39,174,96,0.10)',
    backgroundColor: 'transparent',
  },
  circle3: {
    position: 'absolute',
    bottom: -100,
    left: -60,
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 1,
    borderColor: 'rgba(88,214,141,0.10)',
    backgroundColor: 'transparent',
  },

  // ── Logo ──
  logoSection: {
    alignItems: 'center',
    marginTop: 20,
  },
  logoRing: {
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 1.5,
    borderColor: 'rgba(88,214,141,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  logoInner: {
    width: 148,
    height: 148,
    borderRadius: 74,
    backgroundColor: 'rgba(39,174,96,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: 148,
    height: 148,
  },
  appName: {
    fontSize: 34,
    fontWeight: 'bold',
    color: C.light,
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  tagline: {
    fontSize: 14,
    color: C.textMuted,
    letterSpacing: 0.3,
  },

  // ── Features ──
  featuresRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
  },
  featureItem: {
    alignItems: 'center',
    gap: 8,
  },
  featureIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(39,174,96,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(88,214,141,0.20)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureLabel: {
    fontSize: 12,
    color: C.textMuted,
    fontWeight: '500',
  },

  // ── Slogan ──
  sloganBox: {
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  slogan: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
    lineHeight: 26,
  },

  // ── Boutons ──
  buttonWrap: {
    width: '100%',
    gap: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 50,
    gap: 10,
  },
  buttonText: {
    color: C.white,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  buttonArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: 'rgba(88,214,141,0.40)',
    paddingVertical: 14,
    borderRadius: 50,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: C.light,
    fontSize: 16,
    fontWeight: '500',
  },

  // ── Footer ──
  footer: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.25)',
    letterSpacing: 0.5,
  },
});