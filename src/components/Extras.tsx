import { View } from 'react-native';
import { Card, Eyebrow, Text } from '@/components/ui';
import { useTheme } from '@/lib/theme';
import type { Extra } from '@/lib/types';

function Tags({ words }: { words: string[] }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {words.map((w) => (
        <View key={w} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: c.raised }}>
          <Text style={{ fontSize: 14, color: c.text }}>{w}</Text>
        </View>
      ))}
    </View>
  );
}

/** The optional sections of a detailed entry: synonyms, word pairs, look-alikes, origin, region, related words. */
export function Extras({ extra }: { extra: Extra }) {
  const { c } = useTheme();
  const body = { fontSize: 15, lineHeight: 22, color: c.text } as const;
  return (
    <>
      {extra.syn?.length ? (
        <Card>
          <Eyebrow>Synonyms</Eyebrow>
          <View style={{ gap: 12 }}>
            {extra.syn.map((g, i) => (
              <View key={i} style={{ gap: 6 }}>
                {g.label ? <Text style={{ fontSize: 12, color: c.sub, fontWeight: '600' }}>{g.label}</Text> : null}
                <Tags words={g.words} />
              </View>
            ))}
          </View>
        </Card>
      ) : null}
      {extra.pairs?.length ? (
        <Card>
          <Eyebrow>Common pairs</Eyebrow>
          <Tags words={extra.pairs} />
        </Card>
      ) : null}
      {extra.vs?.length ? (
        <Card>
          <Eyebrow>Don’t confuse with</Eyebrow>
          <View style={{ gap: 10 }}>
            {extra.vs.map((v) => (
              <Text key={v.word} style={body}>
                <Text style={{ fontWeight: '700', color: c.text }}>{v.word}</Text>: {v.note}
              </Text>
            ))}
          </View>
        </Card>
      ) : null}
      {extra.origin ? (
        <Card>
          <Eyebrow>Word origin</Eyebrow>
          <Text style={body}>{extra.origin}</Text>
        </Card>
      ) : null}
      {extra.region ? (
        <Card>
          <Eyebrow>British and American</Eyebrow>
          <Text style={body}>{extra.region}</Text>
        </Card>
      ) : null}
      {extra.related?.length ? (
        <Card>
          <Eyebrow>Related words</Eyebrow>
          <Tags words={extra.related} />
        </Card>
      ) : null}
    </>
  );
}
