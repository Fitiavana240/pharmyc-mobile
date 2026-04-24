// src/context/PrinterContext.tsx — Pharmy-C v4.3
// ============================================================
// Gère la configuration de l'imprimante thermique (Bluetooth/WiFi)
// Sauvegarde les préférences dans AsyncStorage
// ============================================================

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type PrinterType = 'bluetooth' | 'wifi' | null;

export interface PrinterConfig {
  type:        PrinterType;
  name?:       string;   // Nom Bluetooth (ex: "POS-80")
  address?:    string;   // Adresse MAC Bluetooth ou IP WiFi
  port?:       number;   // Port WiFi (défaut 9100)
  paperWidth:  58 | 80;  // Largeur papier en mm
}

interface PrinterContextValue {
  config:      PrinterConfig;
  setConfig:   (c: PrinterConfig) => void;
  isConfigured: boolean;
}

const DEFAULT_CONFIG: PrinterConfig = {
  type:       null,
  paperWidth: 58,
};

const STORAGE_KEY = 'pharmy_printer_config';

const PrinterContext = createContext<PrinterContextValue>({
  config:       DEFAULT_CONFIG,
  setConfig:    () => {},
  isConfigured: false,
});

export function PrinterProvider({ children }: { children: ReactNode }) {
  const [config, setConfigState] = useState<PrinterConfig>(DEFAULT_CONFIG);

  // Charger config sauvegardée au démarrage
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (raw) {
        try { setConfigState(JSON.parse(raw)); } catch {}
      }
    });
  }, []);

  const setConfig = (c: PrinterConfig) => {
    setConfigState(c);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(c));
  };

  const isConfigured = !!(config.type && config.address);

  return (
    <PrinterContext.Provider value={{ config, setConfig, isConfigured }}>
      {children}
    </PrinterContext.Provider>
  );
}

export const usePrinter = () => useContext(PrinterContext);