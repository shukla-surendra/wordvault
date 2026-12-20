import { Alert, Platform, Pressable, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { Text } from '@/components/Text';
import { soft, useTheme } from '@/lib/theme';

export { Text };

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
  const { c, s } = useTheme();
  const bg =
    variant === 'primary' ? (color ?? c.primary) : variant === 'soft' ? c.primarySoft : variant === 'danger' ? c.dangerSoft : 'transparent';
  const fg = variant === 'primary' ? c.onPrimary : variant === 'danger' ? c.danger : (color ?? c.tint);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        variant === 'outline' && { borderWidth: 1.5, borderColor: color ?? c.border },
        style,
      ]}
    >
      <Text style={[s.btnText, { color: fg }]}>{title}</Text>
      {subtitle ? <Text style={[s.btnSub, { color: fg }]}>{subtitle}</Text> : null}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { s } = useTheme();
  return <View style={[s.card, style]}>{children}</View>;
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const { c, s } = useTheme();
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={c.faint}
        selectionColor={c.tint}
        style={[s.input, props.multiline && s.multiline, style]}
        {...props}
      />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { c, s } = useTheme();
  return (
    <Pressable onPress={onPress} style={[s.chip, active && { backgroundColor: c.primary, borderColor: c.primary }]}>
      <Text style={[s.chipText, active && { color: c.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, color }: { label: string; color: string }) {
  const { s, dark } = useTheme();
  return (
    <View style={[s.pill, { backgroundColor: soft(color, dark) }]}>
      <Text style={[s.pillText, { color }]}>{label}</Text>
    </View>
  );
}

/** Small uppercase heading above a section. */
export function Eyebrow({ children, color }: { children: string; color?: string }) {
  const { s } = useTheme();
  return <Text style={[s.eyebrow, { marginBottom: 10 }, color ? { color } : null]}>{children.toUpperCase()}</Text>;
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
