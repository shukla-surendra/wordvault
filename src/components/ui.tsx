import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import type { ComponentRef, ReactNode, Ref } from 'react';

export const C = {
  bg: '#F5F6FA',
  card: '#FFFFFF',
  text: '#111827',
  sub: '#6B7280',
  faint: '#9CA3AF',
  border: '#E5E7EB',
  primary: '#4F46E5',
  primarySoft: '#EEF2FF',
  danger: '#DC2626',
  again: '#EF4444',
  hard: '#F59E0B',
  good: '#10B981',
  easy: '#3B82F6',
  new: '#8B5CF6',
};

type BtnProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'soft' | 'outline' | 'danger';
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  subtitle?: string;
};

export function Btn({ title, onPress, variant = 'primary', color, disabled, style, subtitle }: BtnProps) {
  const bg =
    variant === 'primary' ? (color ?? C.primary) : variant === 'soft' ? C.primarySoft : variant === 'danger' ? '#FEE2E2' : 'transparent';
  const fg = variant === 'primary' ? '#fff' : variant === 'danger' ? C.danger : (color ?? C.primary);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        variant === 'outline' && { borderWidth: 1.5, borderColor: color ?? C.primary },
        style,
      ]}
    >
      <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
      {subtitle ? <Text style={[styles.btnSub, { color: fg }]}>{subtitle}</Text> : null}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={C.faint} style={[styles.input, props.multiline && styles.multiline, style]} {...props} />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && { backgroundColor: C.primary, borderColor: C.primary }]}>
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: color + '1A' }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

/** Cross-platform confirm (Alert buttons don't work on web). */
export function confirm(title: string, message: string, okLabel = 'OK'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, paddingBottom: 32 },
  h1: { fontSize: 28, fontWeight: '800', color: C.text },
  h2: { fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 10 },
  sub: { fontSize: 14, color: C.sub, lineHeight: 20 },
  btn: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '700' },
  btnSub: { fontSize: 12, fontWeight: '500', opacity: 0.85, marginTop: 2 },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  label: { fontSize: 13, fontWeight: '600', color: C.sub, marginBottom: 6 },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: C.text,
  },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, marginRight: 8 },
  chipText: { fontSize: 14, fontWeight: '600', color: C.sub },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
