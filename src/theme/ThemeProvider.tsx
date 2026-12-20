import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { palettes, type Palette, type Scheme } from './tokens';

type Mode = Scheme | 'system';

type ThemeValue = {
  scheme: Scheme;
  mode: Mode;
  colors: Palette;
  setMode: (mode: Mode) => void;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setMode] = useState<Mode>('system');

  const scheme: Scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;

  const toggle = useCallback(() => {
    setMode((current) => {
      const resolved: Scheme = current === 'system' ? (system === 'dark' ? 'dark' : 'light') : current;
      return resolved === 'dark' ? 'light' : 'dark';
    });
  }, [system]);

  const value = useMemo<ThemeValue>(
    () => ({ scheme, mode, colors: palettes[scheme], setMode, toggle }),
    [scheme, mode, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
