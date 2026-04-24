import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../constants/config';
import * as RootNavigation from '../navigation/RootNavigation';


const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const expireHeader = error.response?.headers?.['x-abonnement-expire'];

    // Gestion des abonnements expirés
    if (error.response?.status === 403 && expireHeader) {
      if (!originalRequest._retry) {
        originalRequest._retry = true;
        if (expireHeader === 'owner') {
          await AsyncStorage.removeItem('pharmacie_devise');
          RootNavigation.navigate('/(app)/abonnement');
        } else if (expireHeader === 'employee') {
          const currentRoute = RootNavigation.getCurrentRouteName();
          if (currentRoute !== 'subscription-expired') {
            RootNavigation.navigate('/(app)/subscription-expired');
          }
        }
        return Promise.reject(error);
      }
    }

    // Gestion des tokens expirés
    if (error.response?.status === 401) {
      await AsyncStorage.multiRemove(['access_token', 'user']);
    }

    // Normalisation de l'erreur pour le frontend
    const status = error.response?.status || 500;
    const data = error.response?.data || {};
    const message = data.message || data.detail || error.message || 'Erreur inattendue';
    const details = data.details || null;

    const formattedError = new Error(message);
    (formattedError as any).statusCode = status;
    (formattedError as any).details = details;
    return Promise.reject(formattedError);
  }
);

export default api;