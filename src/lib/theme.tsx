import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';
export type DarkStyle = 'violet' | 'midnight' | 'forest' | 'ember' | 'black';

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

/** Colour variants of the dark theme; each one only changes what differs from `dark`. */
export const DARK_STYLES: Record<DarkStyle, { label: string; colors: Partial<Palette> }> = {
  violet: { label: 'Violet', colors: {} },
  midnight: {
    label: 'Midnight',
    colors: {
      bg: '#0B1220', card: '#121B2E', raised: '#1A2640', border: '#22304D', text: '#EAF0FA', sub: '#9FB0CC', faint: '#62748F',
      primary: '#3B82F6', tint: '#8AB4FF', primarySoft: '#14264A', new: '#7DA8F5', hero: ['#1E3A8A', '#1D4ED8', '#0E7490'],
    },
  },
  forest: {
    label: 'Forest',
    colors: {
      bg: '#0B120E', card: '#131C17', raised: '#1B2721', border: '#243229', text: '#ECF3EE', sub: '#A2B5A8', faint: '#66786C',
      primary: '#2A9A64', tint: '#7FD8A8', primarySoft: '#15301F', new: '#8FD0A8', hero: ['#14532D', '#166534', '#0F766E'],
    },
  },
  ember: {
    label: 'Ember',
    colors: {
      bg: '#14100C', card: '#1E1813', raised: '#2A221B', border: '#362C23', text: '#F5EEE6', sub: '#BBAA98', faint: '#7E6E5E',
      primary: '#C2611A', tint: '#F2B27A', primarySoft: '#3A2615', new: '#E0A070', hero: ['#7C2D12', '#9A3412', '#92400E'],
    },
  },
  black: {
    label: 'Black',
    colors: { bg: '#000000', card: '#0D0D10', raised: '#17171C', border: '#232329', text: '#F4F4F6', sub: '#A3A3AD', faint: '#6B6B76', primarySoft: '#1A1733' },
  },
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

function makeTheme(c: Palette, isDark: boolean) {
  return { c, s: makeStyles(c), dark: isDark };
}
export type Theme = ReturnType<typeof makeTheme>;

const LIGHT_THEME = makeTheme(light, false);
const darkCache = new Map<DarkStyle, Theme>();
function darkTheme(style: DarkStyle): Theme {
  const known = DARK_STYLES[style] ? style : 'violet';
  let theme = darkCache.get(known);
  if (!theme) darkCache.set(known, (theme = makeTheme({ ...dark, ...DARK_STYLES[known].colors }, true)));
  return theme;
}

const ThemeContext = createContext<Theme>(LIGHT_THEME);

export function ThemeProvider({ mode, darkStyle = 'violet', children }: { mode: ThemeMode; darkStyle?: DarkStyle; children: ReactNode }) {
  const system = useColorScheme();
  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  const theme = useMemo(() => (isDark ? darkTheme(darkStyle) : LIGHT_THEME), [isDark, darkStyle]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/** Background tint for a coloured pill or badge. */
export const soft = (color: string, isDark: boolean) => color + (isDark ? '2E' : '1A');
