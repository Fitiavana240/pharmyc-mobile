import { createNavigationContainerRef } from '@react-navigation/native';
import { Router } from 'expo-router';

let globalRouter: Router | null = null;

export const navigationRef = createNavigationContainerRef();

export function setRouter(router: Router) {
  globalRouter = router;
}

export function navigate(path: string, params?: Record<string, any>) {
  if (globalRouter) {
    let url = path;
    if (params && Object.keys(params).length > 0) {
      const query = new URLSearchParams(params).toString();
      url = `${path}?${query}`;
    }
    globalRouter.push(url as any);
  } else {
    console.warn('[RootNavigation] Router not initialized yet. Call setRouter() first.');
  }
}

/**
 * Retourne le nom de la route actuelle, ou undefined si la navigation n'est pas encore prête.
 */
export function getCurrentRouteName(): string | undefined {
  if (navigationRef.isReady()) {
    return navigationRef.getCurrentRoute()?.name;
  }
  return undefined;
}