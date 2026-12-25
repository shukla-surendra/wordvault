import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Sentences } from '@/components/Sentences';
import { Btn, Card, Eyebrow, Text } from '@/components/ui';
import { speak } from '@/lib/speak';
import { F, useTheme } from '@/lib/theme';
import type { Word } from '@/lib/types';

/** Phrases in order, everything visible: tap to hear one, then say it aloud. */
export function PhraseList({ title, phrases, onClose }: { title: string; phrases: Word[]; onClose: () => void }) {
  const { c, s } = useTheme();
  return (
    <SafeAreaView style={s.screen}>
      <View style={[s.row, { justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.h2}>{title}</Text>
          <Text style={[s.sub, { fontSize: 12 }]}>Tap a phrase or sentence to hear it, then say it aloud.</Text>
        </View>
        <Btn title="Close" variant="outline" onPress={onClose} style={{ paddingVertical: 8, paddingHorizontal: 14 }} />
      </View>
      <FlatList
        data={phrases}
        keyExtractor={(w) => w.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        renderItem={({ item, index }) => (
          <>
            {item.category && item.category !== phrases[index - 1]?.category ? (
              <View style={{ marginTop: index ? 14 : 4 }}>
                <Eyebrow color={c.tint}>{item.category}</Eyebrow>
              </View>
            ) : null}
            <Card>
              <Pressable
                onPress={() => speak(item.term)}
                accessibilityRole="button"
                accessibilityLabel={`Listen: ${item.term}`}
                style={({ pressed }) => [s.row, { gap: 12, marginBottom: 12, opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.display, fontSize: 21, lineHeight: 28, fontWeight: '700', color: c.text }}>
                    {index + 1}. {item.term}
                  </Text>
                  <Text style={[s.sub, { marginTop: 2 }]}>{item.meaning}</Text>
                </View>
                <Ionicons name="volume-high" size={22} color={c.tint} />
              </Pressable>
              {item.example ? <Sentences text={item.example} /> : null}
              {item.usage ? (
                <View style={[s.row, { gap: 8, marginTop: 12, alignItems: 'flex-start' }]}>
                  <Ionicons name="bulb" size={16} color={c.tint} style={{ marginTop: 2 }} />
                  <Text style={[s.sub, { flex: 1 }]}>{item.usage}</Text>
                </View>
              ) : null}
            </Card>
          </>
        )}
      />
    </SafeAreaView>
  );
}
