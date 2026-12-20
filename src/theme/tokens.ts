/**
 * Rounds design tokens. One source of truth for colour, type, space and motion.
 * Measured contrast is recorded in DESIGN.md; nothing here is eyeballed.
 */

export type Scheme = 'light' | 'dark';

export type Palette = {
  ground: string;
  surface: string;
  raised: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  pass: string;
  fail: string;
  warn: string;
};

const light: Palette = {
  ground: '#F2F5F3',
  surface: '#FFFFFF',
  raised: '#E7ECE9',
  line: '#CBD5D0',
  text: '#101917',
  muted: '#55635E',
  accent: '#FFC400',
  onAccent: '#101917',
  pass: '#1B7F4B',
  fail: '#C2352B',
  warn: '#B26B00',
};

const dark: Palette = {
  ground: '#0E1513',
  surface: '#16201D',
  raised: '#1E2A26',
  line: '#2A3733',
  text: '#E9EFEC',
  muted: '#9AAAA3',
  accent: '#FFC400',
  onAccent: '#101917',
  pass: '#3DD68C',
  fail: '#FF6B5E',
  warn: '#F5C451',
};

export const palettes: Record<Scheme, Palette> = { light, dark };

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

export const type = {
  data: 'JetBrainsMono_500Medium',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemi: 'Barlow_600SemiBold',
  dense: 'BarlowSemiCondensed_400Regular',
  denseSemi: 'BarlowSemiCondensed_600SemiBold',
  size: { xs: 12, sm: 14, md: 16, lg: 20, xl: 28, display: 34 },
} as const;

export const motion = {
  fast: 120,
  base: 180,
  slow: 220,
} as const;

/** Minimum touch target, in points. Nothing interactive may be smaller. */
export const touchTarget = 44;
