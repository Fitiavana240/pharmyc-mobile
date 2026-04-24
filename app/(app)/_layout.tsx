// app/(app)/_layout.tsx
import { useNavigationHistory } from '../../src/context/NavigationHistoryContext';
import React, { useEffect, useState } from 'react';
import { Drawer } from 'expo-router/drawer';
import { useAuth } from '../../src/context/AuthContext';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { menuService } from '../../src/services/menuService';
import {
  View, ActivityIndicator, Text, TouchableOpacity,
  StyleSheet, Alert, LogBox,
  BackHandler,
} from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import { DrawerActions } from '@react-navigation/native';
import { ROLES } from '../../src/constants/roles';
import { COLORS } from '../../src/constants/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../../src/constants/config';
import api from '../../src/services/api';
import { MENU_ROUTE_MAP, getMenuIcon } from '../../src/utils/menuPath';

LogBox.ignoreLogs(['Unable to activate keep awake']);

// Fonction unique de mapping backend → expo route
function toExpoRoute(backendPath: string): string | null {
  return MENU_ROUTE_MAP[backendPath] ?? null;
}

// Menu statique pour l'admin
const ADMIN_MENUS: { label: string; icon: string; path: string }[] = [
  { label: 'Tableau de bord', icon: 'home',             path: '/(app)/admin' },
  { label: 'Pharmacies',      icon: 'business',         path: '/(app)/admin/pharmacies' },
  { label: 'Employés',        icon: 'people',           path: '/(app)/admin/employes' },
  { label: 'Fournisseurs',    icon: 'business-outline', path: '/(app)/admin/fournisseurs' },
  { label: 'Messages',        icon: 'chatbubbles',      path: '/(app)/admin/messages' },
  { label: 'Historique',      icon: 'time',             path: '/(app)/admin/historique' },
  { label: 'Alertes',         icon: 'warning',          path: '/(app)/admin/alertes' },
];

// Fallback pour les utilisateurs sans menus backend
function buildFallback(role?: string) {
  const all = [
    { label: 'Dashboard',      icon: 'home',              path: '/(app)/dashboard',      roles: ['*'] },
    { label: 'Produits',       icon: 'cube',              path: '/(app)/produits',       roles: ['vendeur','proprietaire','gestionnaire_stock','admin'] },
    { label: 'Ventes',         icon: 'cart',              path: '/(app)/ventes',         roles: ['vendeur','caissier','proprietaire','admin'] },
    { label: 'Clients',        icon: 'person',            path: '/(app)/clients',        roles: ['vendeur','caissier','proprietaire','admin'] },
    { label: 'Ordonnances',    icon: 'medkit',            path: '/(app)/ordonnances',    roles: ['vendeur','proprietaire','admin'] },
    { label: 'Entrées stock',  icon: 'arrow-down-circle', path: '/(app)/entrees-stock',  roles: ['proprietaire','gestionnaire_stock','admin'] },
    { label: 'Sorties stock',  icon: 'arrow-up-circle',   path: '/(app)/sorties-stock',  roles: ['proprietaire','gestionnaire_stock','admin'] },
    { label: 'Fournisseurs',   icon: 'business-outline',  path: '/(app)/fournisseurs',   roles: ['proprietaire','gestionnaire_stock','admin'] },
    { label: 'Bons commande',  icon: 'document-text',     path: '/(app)/bons-commande',  roles: ['proprietaire','gestionnaire_stock','admin'] },
    { label: 'Retours',        icon: 'return-down-back',  path: '/(app)/retours',        roles: ['vendeur','proprietaire','admin'] },
    { label: 'Factures',       icon: 'receipt',           path: '/(app)/factures',       roles: ['vendeur','caissier','proprietaire','admin'] },
    { label: 'Rapports',       icon: 'bar-chart',         path: '/(app)/rapports',       roles: ['proprietaire','gestionnaire_stock','admin'] },
    { label: 'Employés',       icon: 'people',            path: '/(app)/employes',       roles: ['proprietaire','admin'] },
    { label: 'Historique',     icon: 'time',              path: '/(app)/historique',     roles: ['*'] },
    { label: 'Mon compte',     icon: 'person-circle',     path: '/(app)/mon-compte',     roles: ['*'] },
    { label: 'Abonnements',    icon: 'card',              path: '/(app)/abonnements',    roles: ['proprietaire','admin'] },
  ];
  if (!role) return all.filter(m => m.roles.includes('*'));
  return all.filter(m => m.roles.includes('*') || m.roles.includes(role));
}

// Bouton hamburger
export function DrawerToggleButton({ navigation }: { navigation: any }) {
  return (
    <TouchableOpacity
      style={styles.hamburger}
      onPress={() => navigation.dispatch(DrawerActions.toggleDrawer())}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <Ionicons name="menu" size={26} color={COLORS.secondary} />
    </TouchableOpacity>
  );
}

// Compteurs pour les badges
async function fetchBadgeCounts(): Promise<{ notifs: number; messages: number }> {
  try {
    const token = await AsyncStorage.getItem('access_token');
    if (!token) return { notifs: 0, messages: 0 };
    const headers = { Authorization: `Bearer ${token}` };
    const [notifRes, convRes] = await Promise.allSettled([
      fetch(`${API_BASE_URL}/notifications-v2/count`, { headers }),
      fetch(`${API_BASE_URL}/messages/conversations`, { headers }),
    ]);
    let notifs = 0;
    if (notifRes.status === 'fulfilled') {
      const d = await notifRes.value.json().catch(() => ({}));
      notifs = d?.total ?? 0;
    }
    let messages = 0;
    if (convRes.status === 'fulfilled') {
      const d = await convRes.value.json().catch(() => []);
      if (Array.isArray(d)) {
        messages = d.reduce((s: number, c: any) => s + (c.non_lus ?? 0), 0);
      }
    }
    return { notifs, messages };
  } catch {
    return { notifs: 0, messages: 0 };
  }
}

// Contenu du drawer
function CustomDrawerContent(props: any) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const drawerNav = props.navigation;
  const history = useNavigationHistory();

  const { goBack } = useNavigationHistory();

  const [menus, setMenus] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [nbNotifs, setNbNotifs] = useState(0);
  const [nbMessages, setNbMessages] = useState(0);

  const isAdmin = user?.role === ROLES.ADMIN;

  useEffect(() => {
  const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
    goBack();
    return true;
  });
  return () => subscription.remove();
  }, [goBack]);
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => { if (!cancelled) setLoaded(true); }, 3000);

    if (!isAdmin) {
      api.get('/abonnements/mon-abonnement')
        .then(aboRes => {
          const abo = aboRes.data;
          if (abo.actif && abo.statut !== 'suspendu') {
            menuService.getMyMenus()
              .then((data: any) => {
                if (!cancelled) setMenus(Array.isArray(data) ? data : []);
              })
              .catch(() => {})
              .finally(() => { clearTimeout(timer); if (!cancelled) setLoaded(true); });
          } else {
            clearTimeout(timer);
            if (!cancelled) setLoaded(true);
          }
        })
        .catch(() => {
          clearTimeout(timer);
          if (!cancelled) setLoaded(true);
        });
    } else {
      clearTimeout(timer);
      setLoaded(true);
    }

    fetchBadgeCounts().then(({ notifs, messages }) => {
      if (!cancelled) { setNbNotifs(notifs); setNbMessages(messages); }
    });

    return () => { cancelled = true; clearTimeout(timer); };
  }, [isAdmin]);

  // Navigation : ferme le drawer puis navigue
  const navigate = (path: string) => {
  const route = toExpoRoute(path);
  if (!route) return;
  drawerNav.dispatch(DrawerActions.closeDrawer());
  setTimeout(() => history.push(route), 150);
};

  const navigateDirect = (route: string) => {
    drawerNav.dispatch(DrawerActions.closeDrawer());
    setTimeout(() => history.push(route), 150);
  };
  const handleLogout = () => {
    drawerNav.dispatch(DrawerActions.closeDrawer());
    setTimeout(() => {
      Alert.alert('Déconnexion', 'Voulez-vous vous déconnecter ?', [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Déconnecter', style: 'destructive', onPress: logout },
      ]);
    }, 200);
  };

  let menusAfficher = [];
  if (isAdmin) {
    menusAfficher = ADMIN_MENUS;
  } else {
    const menusValides = menus.filter(m => toExpoRoute(m.path) !== null);
    if (menusValides.length > 0) {
      menusAfficher = menusValides.map(m => ({ label: m.name, icon: getMenuIcon(m.name), path: m.path }));
    } else {
      menusAfficher = buildFallback(user?.role);
    }
  }

  if (!loaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 50 }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <DrawerContentScrollView {...props} showsVerticalScrollIndicator={false}>
      {/* En-tête */}
      <View style={styles.header}>
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>
            {(user?.nom ?? 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.appName}>Pharmy-C</Text>
        <Text style={styles.userName}>{user?.nom ?? 'Utilisateur'}</Text>
        <Text style={styles.userRole}>
          {roleLabel(user?.role)}
          {user?.pharmacie_id ? ` · Pharmacie #${user.pharmacie_id}` : ''}
        </Text>
      </View>

      {/* Menus */}
      {menusAfficher.map((item: any) => (
        <MenuItem
          key={item.path}
          icon={item.icon}
          label={item.label}
          onPress={() => {
            if (item.path.startsWith('/(app)/admin')) navigateDirect(item.path);
            else navigate(item.path);
          }}
        />
      ))}

      {/* Section Communication (non-admin) */}
      {!isAdmin && (
        <>
          <View style={styles.separator}>
            <Text style={styles.separatorLabel}>Communication</Text>
          </View>
          <MenuItem
            icon="chatbubbles"
            label="Messages"
            badge={nbMessages}
            onPress={() => navigateDirect('/(app)/messages')}
          />
          <MenuItem
            icon="notifications"
            label="Notifications"
            badge={nbNotifs}
            badgeColor={COLORS.danger}
            onPress={() => navigateDirect('/(app)/notifications')}
          />
        </>
      )}

      {/* Déconnexion */}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={22} color={COLORS.danger} />
        <Text style={styles.logoutText}>Déconnexion</Text>
      </TouchableOpacity>
    </DrawerContentScrollView>
  );
}

function MenuItem({ icon, label, onPress, badge, badgeColor }: any) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={22} color={COLORS.primary} />
        {badge > 0 && (
          <View style={[styles.badge, { backgroundColor: badgeColor || COLORS.primary }]}>
            <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
          </View>
        )}
      </View>
      <Text style={styles.menuText}>{label}</Text>
      {badge > 0 && (
        <Text style={[styles.badgeInline, { color: badgeColor || COLORS.primary }]}>
          {badge} nouveau{badge > 1 ? 'x' : ''}
        </Text>
      )}
    </TouchableOpacity>
  );
}

function roleLabel(role?: string): string {
  const map: Record<string, string> = {
    admin: 'Admin',
    proprietaire: 'Propriétaire',
    vendeur: 'Vendeur',
    caissier: 'Caissier',
    gestionnaire_stock: 'Gestionnaire stock',
  };
  return map[role ?? ''] ?? role ?? '—';
}

const styles = StyleSheet.create({
  hamburger: { marginLeft: 14, padding: 6 },
  header: {
    padding: 20, paddingTop: 50,
    backgroundColor: COLORS.primary,
    marginBottom: 8,
  },
  headerAvatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 10,
  },
  headerAvatarText: { fontSize: 22, fontWeight: 'bold', color: '#fff' },
  appName:    { fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 2 },
  userName:   { fontSize: 15, fontWeight: '600', color: '#fff' },
  userRole:   { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  menuItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
    gap: 14,
  },
  menuText:    { fontSize: 15, color: COLORS.secondary, flex: 1 },
  iconWrap:    { position: 'relative', width: 24, alignItems: 'center' },
  badge: {
    position: 'absolute', top: -6, right: -8,
    backgroundColor: COLORS.primary,
    borderRadius: 8, minWidth: 16, height: 16,
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5, borderColor: '#fff',
  },
  badgeText:   { fontSize: 9, color: '#fff', fontWeight: 'bold' },
  badgeInline: { fontSize: 11, fontWeight: '600', marginLeft: 'auto' },
  separator: {
    paddingHorizontal: 20, paddingVertical: 8,
    backgroundColor: '#f8f8f8',
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
    borderTopWidth: 1, borderTopColor: '#f0f0f0',
  },
  separatorLabel: { fontSize: 11, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.8 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16,
    marginTop: 8, gap: 14,
    borderTopWidth: 1, borderTopColor: '#f0f0f0',
  },
  logoutText: { fontSize: 15, color: COLORS.danger, fontWeight: '500' },
});

export default function AppLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ marginTop: 10 }}>Chargement...</Text>
      </View>
    );
  }

  if (!user) return <Redirect href="/login" />;
  if (!user.pharmacie_id && user.role !== ROLES.ADMIN) {
    return <Redirect href="/creer-pharmacie" />;
  }

  return (
    <Drawer
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={({ navigation }) => ({
        headerShown: true,
        headerStyle: { backgroundColor: '#fff', elevation: 1, shadowOpacity: 0.06 },
        headerTintColor: COLORS.secondary,
        headerTitleStyle: { fontSize: 17, fontWeight: '700', color: COLORS.secondary },
        headerLeft: () => <DrawerToggleButton navigation={navigation} />,
        drawerPosition: 'left',
        drawerType: 'slide',
        drawerStyle: { width: 280, backgroundColor: '#fff' },
        overlayColor: 'rgba(0,0,0,0.4)',
        swipeEnabled: true,
        swipeMinDistance: 10,
      })}
    />
  );
}