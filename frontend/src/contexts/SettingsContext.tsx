import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getSettings } from '../api/admin';

interface AppSettings {
  appName: string;
  appLogo: string | null;
  logoUrl: string | null;
  whatsappNumber: string | null;
  commissionRate: number;
  loading: boolean;
  refresh: () => Promise<void>;
}

const SettingsContext = createContext<AppSettings>({
  appName: 'KAP IMS',
  appLogo: null,
  logoUrl: null,
  whatsappNumber: null,
  commissionRate: 1,
  loading: true,
  refresh: async () => {},
});

const STORAGE_BASE = (import.meta.env.VITE_APP_BASE_URL || 'http://localhost:8000') + '/storage/';

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [appName, setAppName] = useState('KAP IMS');
  const [appLogo, setAppLogo] = useState<string | null>(null);
  const [whatsappNumber, setWhatsappNumber] = useState<string | null>(null);
  const [commissionRate, setCommissionRate] = useState<number>(1);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await getSettings();
      setAppName(data.app_name || 'KAP IMS');
      setAppLogo(data.app_logo || null);
      setWhatsappNumber(data.whatsapp_number || null);
      setCommissionRate(typeof data.commission_rate === 'number' ? data.commission_rate : 1);
    } catch {
      // Keep defaults
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logoUrl = appLogo ? `${STORAGE_BASE}${appLogo}` : null;

  return (
    <SettingsContext.Provider value={{ appName, appLogo, logoUrl, whatsappNumber, commissionRate, loading, refresh }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
