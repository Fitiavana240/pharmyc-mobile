// src/services/printerService.ts
import TcpSocket from 'react-native-tcp-socket';

export const imprimerTicket = (config: any, data: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (config.printer_type === 'wifi') {
      const client = TcpSocket.createConnection(
        {
          port: config.port || 9100,
          host: config.ip_address,
        },
        () => {
          const buffer = Buffer.from(data, 'ascii');
          client.write(buffer);
          client.destroy();   // ferme la connexion après envoi
          resolve();
        }
      );
      client.on('error', (err) => {
        console.error('Erreur TCP:', err);
        reject(new Error('Impossible de se connecter à l’imprimante'));
      });
    } else if (config.printer_type === 'bluetooth') {
      // Pour Bluetooth, utiliser une librairie comme react-native-bluetooth-escpos-printer
      reject(new Error('Bluetooth non implémenté'));
    } else {
      reject(new Error('Type d’imprimante inconnu'));
    }
  });
};