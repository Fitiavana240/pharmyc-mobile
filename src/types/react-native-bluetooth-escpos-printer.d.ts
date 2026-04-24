declare module 'react-native-bluetooth-escpos-printer' {
  export const BluetoothManager: {
    scanDevices: () => Promise<void>;
    stopScan: () => Promise<void>;
    onDeviceFound: (callback: (device: any) => void) => { remove: () => void };
    connect: (address: string) => Promise<void>;
    disconnect: () => Promise<void>;
    printText: (text: string, options?: any) => Promise<void>;
  };
  export const NetPrinter: {
    connectPrinter: (ip: string, port: number) => Promise<void>;
    disconnectPrinter: () => Promise<void>;
    printText: (text: string, options?: any) => Promise<void>;
  };
}