import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import { Sentences } from '@/components/Sentences';
import { Text } from '@/components/Text';
import { useTheme } from '@/lib/theme';
import type { Sense } from '@/lib/types';

/** Each meaning of a word, numbered, with its own example sentences. */
export function Senses({ senses, usage }: { senses: Sense[]; usage: string }) {
  const { c } = useTheme();
  return (
    <View style={{ width: '100%', gap: 22 }}>
      {senses.map((s, i) => (
        <View key={i} style={{ gap: 10 }}>
          {(senses.length > 1 || s.label !== '') && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {senses.length > 1 && (
                <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: c.onPrimary, fontWeight: '800', fontSize: 12 }}>{i + 1}</Text>
                </View>
              )}
              <Text style={{ fontSize: 11, fontWeight: '700', color: c.tint, letterSpacing: 1.2, flexShrink: 1 }}>{s.label.toUpperCase()}</Text>
            </View>
          )}
          <Text style={{ fontSize: 16, lineHeight: 23, color: c.text }}>{s.meaning}</Text>
          {s.hi ? <Text style={{ fontSize: 14, lineHeight: 20, color: c.sub }}>{s.hi}</Text> : null}
          {s.examples.length > 0 && <Sentences text={s.examples.join('\n')} />}
        </View>
      ))}
      {usage ? (
        <View style={{ backgroundColor: c.primarySoft, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 10 }}>
          <Ionicons name="bulb" size={20} color={c.tint} style={{ marginTop: 1 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: c.tint, letterSpacing: 1.2, marginBottom: 4 }}>HOW TO USE IT</Text>
            <Text style={{ fontSize: 15, lineHeight: 22, color: c.text }}>{usage}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
