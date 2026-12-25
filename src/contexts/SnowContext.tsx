import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SNOW_STORAGE_KEY = 'snow_effect_enabled';

interface SnowContextValue {
  snowEnabled: boolean;
  setSnowEnabled: (enabled: boolean) => void;
}

const SnowContext = createContext<SnowContextValue>({
  snowEnabled: true,
  setSnowEnabled: () => {},
});

export function SnowProvider({ children }: { children: ReactNode }) {
  const [snowEnabled, setSnowEnabledState] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(SNOW_STORAGE_KEY)
      .then((value) => {
        if (value === '0') setSnowEnabledState(false);
      })
      .catch(() => {});
  }, []);

  const setSnowEnabled = (enabled: boolean) => {
    setSnowEnabledState(enabled);
    AsyncStorage.setItem(SNOW_STORAGE_KEY, enabled ? '1' : '0').catch(() => {});
  };

  return (
    <SnowContext.Provider value={{ snowEnabled, setSnowEnabled }}>
      {children}
    </SnowContext.Provider>
  );
}

export function useSnow() {
  return useContext(SnowContext);
}
