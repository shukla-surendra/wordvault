import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

const light = {
  bg: '#F7F5F0', // warm paper
  card: '#FFFFFF',
  raised: '#F3F0EA', // sentence rows, inset areas
  text: '#1C1B22',
  sub: '#5E5B6B',
  faint: '#9C98A8',
  border: '#E9E5DC',
  primary: '#5A47E0', // fills (buttons, active chips)
  tint: '#5A47E0', // text and icons in the accent colour
  primarySoft: '#EEEBFF',
  onPrimary: '#FFFFFF',
  danger: '#D93A3F',
  dangerSoft: '#FDE8E8',
  again: '#E5484D',
  hard: '#E89A0C',
  good: '#12A594',
  easy: '#3E63DD',
  new: '#8E4EC6',
  hero: ['#5A47E0', '#9B3FC4', '#D0478F'] as readonly [string, string, ...string[]],
  shadow: 0.07,
};

export type Palette = typeof light;

const dark: Palette = {
  bg: '#0E0D14',
  card: '#18171F',
  raised: '#211F2B',
  text: '#F2F0F7',
  sub: '#ABA7BA',
  faint: '#6E6A80',
  border: '#2A2836',
  primary: '#6E5CF0',
  tint: '#A99DFF',
  primarySoft: '#25213F',
  onPrimary: '#FFFFFF',
  danger: '#FF6B6F',
  dangerSoft: '#3A1D22',
  again: '#F2555A',
  hard: '#E8A31C',
  good: '#22B89F',
  easy: '#5B7CF0',
  new: '#B18AF5',
  hero: ['#3F31B8', '#7A2FA6', '#B0347A'],
  shadow: 0,
};

/**
 * Font families. Text picks a weight file from `fontWeight` (see components/Text.tsx);
 * use fontFamily: F.display for the serif headline face.
 */
export const F = { display: 'display', body: 'body', mono: 'monospace' } as const;

export const FONT_FILES = {
  body: {
    '400': 'PlusJakartaSans_400Regular',
    '500': 'PlusJakartaSans_500Medium',
    '600': 'PlusJakartaSans_600SemiBold',
    '700': 'PlusJakartaSans_700Bold',
    '800': 'PlusJakartaSans_800ExtraBold',
  },
  display: {
    '400': 'Fraunces_600SemiBold',
    '500': 'Fraunces_600SemiBold',
    '600': 'Fraunces_600SemiBold',
    '700': 'Fraunces_700Bold',
    '800': 'Fraunces_700Bold',
  },
  displayItalic: 'Fraunces_600SemiBold_Italic',
} as const;

function makeStyles(c: Palette) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    content: { padding: 18, paddingBottom: 36 },
    h1: { fontFamily: F.display, fontSize: 32, fontWeight: '700', color: c.text, letterSpacing: -0.5 },
    h2: { fontSize: 17, fontWeight: '700', color: c.text, marginBottom: 12 },
    sub: { fontSize: 14, color: c.sub, lineHeight: 21 },
    eyebrow: { fontSize: 11, fontWeight: '800', color: c.faint, letterSpacing: 1.4 },
    btn: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    btnText: { fontSize: 16, fontWeight: '700' },
    btnSub: { fontSize: 12, fontWeight: '500', opacity: 0.85, marginTop: 2 },
    card: {
      backgroundColor: c.card,
      borderRadius: 22,
      padding: 18,
      marginBottom: 14,
      borderWidth: c.shadow ? 0 : 1,
      borderColor: c.border,
      shadowColor: '#2A1F5C',
      shadowOpacity: c.shadow,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: c.shadow ? 2 : 0,
    },
    label: { fontSize: 13, fontWeight: '700', color: c.sub, marginBottom: 8 },
    input: {
      fontFamily: F.body,
      backgroundColor: c.raised,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: c.text,
    },
    multiline: { minHeight: 90, textAlignVertical: 'top' },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, marginRight: 8 },
    chipText: { fontSize: 13, fontWeight: '600', color: c.sub },
    pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
    pillText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
    row: { flexDirection: 'row', alignItems: 'center' },
  });
}

export type Styles = ReturnType<typeof makeStyles>;

const THEMES = {
  light: { c: light, s: makeStyles(light), dark: false },
  dark: { c: dark, s: makeStyles(dark), dark: true },
};
export type Theme = (typeof THEMES)['light'];

const ThemeContext = createContext<Theme>(THEMES.light);

export function ThemeProvider({ mode, children }: { mode: ThemeMode; children: ReactNode }) {
  const system = useColorScheme();
  const name = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  const theme = useMemo(() => THEMES[name], [name]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/** Background tint for a coloured pill or badge. */
export const soft = (color: string, isDark: boolean) => color + (isDark ? '2E' : '1A');
