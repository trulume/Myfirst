import React, { createContext, useContext, useEffect, useState } from 'react';
import { PlatformSettings } from '../types';
import { subscribeToSettings, DEFAULT_SETTINGS } from '../services/settingsService';

interface SettingsContextType {
  settings: PlatformSettings;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextType>({
  settings: DEFAULT_SETTINGS,
  loading: true,
});

export const useSettings = () => useContext(SettingsContext);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  console.log("SettingsProvider rendering, loading:", loading);

  useEffect(() => {
    const unsubscribe = subscribeToSettings((newSettings) => {
      setSettings(newSettings);
      setLoading(false);
    });

    // Fallback: if settings don't load within 5 seconds, use defaults
    const timer = setTimeout(() => {
      setLoading(false);
    }, 5000);

    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
};
