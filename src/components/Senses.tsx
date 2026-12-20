import { Text, View } from 'react-native';
import { Sentences } from '@/components/Sentences';
import { C } from '@/components/ui';
import type { Sense } from '@/lib/types';

/** Each meaning of a word, numbered, with its own example sentences. */
export function Senses({ senses, usage }: { senses: Sense[]; usage: string }) {
  return (
    <View style={{ width: '100%', gap: 18 }}>
      {senses.map((s, i) => (
        <View key={i} style={{ gap: 8 }}>
          {(senses.length > 1 || s.label !== '') && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {senses.length > 1 && (
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{i + 1}</Text>
              </View>
            )}
            <Text style={{ fontSize: 12, fontWeight: '800', color: C.primary, letterSpacing: 0.5 }}>{s.label.toUpperCase()}</Text>
          </View>
          )}
          <Text style={{ fontSize: 17, lineHeight: 24, color: C.text }}>{s.meaning}</Text>
          {s.examples.length > 0 && <Sentences text={s.examples.join('\n')} />}
        </View>
      ))}
      {usage ? (
        <View style={{ backgroundColor: C.primarySoft, borderRadius: 10, padding: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: C.primary, marginBottom: 4 }}>HOW TO USE IT</Text>
          <Text style={{ fontSize: 15, lineHeight: 21, color: C.text }}>{usage}</Text>
        </View>
      ) : null}
    </View>
  );
}
