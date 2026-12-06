import { useColorScheme } from 'react-native';

// Design rules (ui-taste anti-slop laws):
// - ONE accent (teal), used only for the primary action, active state and progress.
// - ONE grey family (cool slate greys).
// - Shape lock: cards 16, buttons 12, inputs / chips 10. Nothing else.

export type Palette = {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  accent: string;
  accentPressed: string;
  onAccent: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
};

const light: Palette = {
  background: '#F4F6F8',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF1F4',
  border: '#DDE2E7',
  text: '#0F172A',
  textMuted: '#475467',
  textSubtle: '#667085',
  accent: '#0F766E',
  accentPressed: '#0B5F58',
  onAccent: '#FFFFFF',
  accentSoft: '#E3F2F0',
  danger: '#B42318',
  dangerSoft: '#FEF3F2',
  warning: '#93370D',
  warningSoft: '#FEF6E7',
};

const dark: Palette = {
  background: '#0B1016',
  surface: '#141B23',
  surfaceMuted: '#1B242E',
  border: '#27313C',
  text: '#E8EDF2',
  textMuted: '#A3AEBB',
  textSubtle: '#8794A2',
  accent: '#2DB3A3',
  accentPressed: '#25998B',
  onAccent: '#04201D',
  accentSoft: '#11302D',
  danger: '#F97066',
  dangerSoft: '#2B1513',
  warning: '#F7B955',
  warningSoft: '#2B2112',
};

export const radius = { card: 16, button: 12, input: 10 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const type = {
  title: { fontSize: 22, fontWeight: '700' },
  heading: { fontSize: 13, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
  body: { fontSize: 16, fontWeight: '400' },
  label: { fontSize: 16, fontWeight: '500' },
  caption: { fontSize: 13, fontWeight: '400' },
} as const;

export function useTheme() {
  const scheme = useColorScheme();
  const dark_ = scheme === 'dark';
  return { colors: dark_ ? dark : light, dark: dark_ };
}

export const palettes = { light, dark };
