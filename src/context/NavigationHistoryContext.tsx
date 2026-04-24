import React, { createContext, useContext, useRef, ReactNode, useCallback } from 'react';
import { useRouter, useSegments } from 'expo-router';

type NavigationHistoryContextType = {
  push: (route: string) => void;
  replace: (route: string) => void;
  goBack: () => void;
  canGoBack: () => boolean;
};

const NavigationHistoryContext = createContext<NavigationHistoryContextType | undefined>(undefined);

export const NavigationHistoryProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const segments = useSegments();
  const history = useRef<string[]>([]);
  const isPushing = useRef(false);

  // Met à jour l'historique à chaque changement de route
  React.useEffect(() => {
    const currentRoute = '/' + segments.join('/');
    if (!isPushing.current && history.current[history.current.length - 1] !== currentRoute) {
      history.current.push(currentRoute);
    }
    isPushing.current = false;
  }, [segments]);

  const push = useCallback((route: string) => {
    isPushing.current = true;
    history.current.push(route);
    router.push(route as any);
  }, [router]);

  const replace = useCallback((route: string) => {
    isPushing.current = true;
    if (history.current.length > 0) {
      history.current[history.current.length - 1] = route;
    } else {
      history.current.push(route);
    }
    router.replace(route as any);
  }, [router]);

  const goBack = useCallback(() => {
    if (history.current.length > 1) {
      history.current.pop();
      const previousRoute = history.current[history.current.length - 1];
      isPushing.current = true;
      router.replace(previousRoute as any);
    } else {
      // Plus d'historique → retour au dashboard
      isPushing.current = true;
      router.replace('/(app)/dashboard');
    }
  }, [router]);

  const canGoBack = useCallback(() => history.current.length > 1, []);

  return (
    <NavigationHistoryContext.Provider value={{ push, replace, goBack, canGoBack }}>
      {children}
    </NavigationHistoryContext.Provider>
  );
};

export const useNavigationHistory = () => {
  const ctx = useContext(NavigationHistoryContext);
  if (!ctx) throw new Error('useNavigationHistory must be used within NavigationHistoryProvider');
  return ctx;
};