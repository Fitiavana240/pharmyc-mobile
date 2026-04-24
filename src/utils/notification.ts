// src/utils/notification.ts
import { Alert, Platform } from 'react-native';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export const showNotification = (type: NotificationType, message: string, details?: any) => {
  let title = '';
  let color = '';
  switch (type) {
    case 'success':
      title = '✅ Succès';
      color = 'green';
      break;
    case 'error':
      title = '❌ Erreur';
      color = 'red';
      break;
    case 'warning':
      title = '⚠️ Attention';
      color = 'orange';
      break;
    case 'info':
      title = 'ℹ️ Info';
      color = 'blue';
      break;
  }
  
  let fullMessage = message;
  if (details && Array.isArray(details)) {
    const errorDetails = details.map(d => `• ${d.field}: ${d.message}`).join('\n');
    fullMessage += `\n\n${errorDetails}`;
  }
    Alert.alert(title, fullMessage, [{ text: 'OK' }], {
  });
};

export const showSuccess = (message: string) => showNotification('success', message);
export const showError = (message: string, details?: any) => showNotification('error', message, details);
export const showWarning = (message: string) => showNotification('warning', message);
export const showInfo = (message: string) => showNotification('info', message);