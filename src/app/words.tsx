import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WordDetail } from '@/components/WordDetail';
import { Chip, Pill, Text } from '@/components/ui';
import { F, useTheme } from '@/lib/theme';
import { dueLabel, isDue, statusOf, type WordStatus } from '@/lib/srs';
import { speak } from '@/lib/speak';
import { deckCounts, useStore } from '@/lib/store';
import { useNow } from '@/lib/useNow';
import type { Word } from '@/lib/types';

type Filter = 'all' | 'due' | WordStatus;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'due', label: 'Due' },
  { key: 'new', label: 'New' },
  { key: 'learning', label: 'Learning' },
  { key: 'mastered', label: 'Mastered' },
];

/** How many words have each non-empty value of `key`, most common first. */
function countBy(words: Word[], key: 'category' | 'particle'): [string, number][] {
  const m = new Map<string, number>();
  for (const w of words) if (w[key]) m.set(w[key], (m.get(w[key]) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function ChipRow({ label, items, value, onChange }: { label: string; items: [string, number][]; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10, flexGrow: 0 }}>
      <Chip label={`Any ${label.toLowerCase()}`} active={!value} onPress={() => onChange(null)} />
      {items.map(([v, n]) => (
        <Chip key={v} label={`${v} · ${n}`} active={value === v} onPress={() => onChange(value === v ? null : v)} />
      ))}
    </ScrollView>
  );
}

export default function Words() {
  const { c: C, s: styles } = useTheme();
  const STATUS_COLOR: Record<WordStatus, string> = { new: C.new, learning: C.hard, mastered: C.good };
  const { data } = useStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [deck, setDeck] = useState<string | null>(null);
  const decks = useMemo(() => deckCounts(data.words), [data.words]);
  const [topic, setTopic] = useState<string | null>(null);
  const [particle, setParticle] = useState<string | null>(null);
  // Topic and particle filters, for the decks that have them.
  const inDeck = useMemo(() => (deck ? data.words.filter((w) => w.deck === deck) : []), [data.words, deck]);
  const topics = useMemo(() => countBy(inDeck, 'category'), [inDeck]);
  const particles = useMemo(() => countBy(inDeck, 'particle'), [inDeck]);
  const chooseDeck = (d: string | null) => {
    setDeck(d);
    setTopic(null);
    setParticle(null);
  };
  const [editing, setEditing] = useState<Word | null>(null);

  const [now] = useNow();
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.words
      .filter((w) => {
        if (deck && w.deck !== deck) return false;
        if (topic && w.category !== topic) return false;
        if (particle && w.particle !== particle) return false;
        if (filter === 'due' && !isDue(w, now)) return false;
        if (filter !== 'all' && filter !== 'due' && statusOf(w) !== filter) return false;
        return !q || w.term.toLowerCase().includes(q) || w.meaning.toLowerCase().includes(q);
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [data.words, query, filter, deck, topic, particle, now]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <Text style={styles.h1}>Words</Text>
        <View style={[styles.input, styles.row, { marginTop: 12, paddingVertical: 0 }]}>
          <Ionicons name="search" size={18} color={C.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${data.words.length} words`}
            placeholderTextColor={C.faint}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 8, fontSize: 16, color: C.text, fontFamily: styles.input.fontFamily }}
            selectionColor={C.tint}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10}>
              <Ionicons name="close-circle" size={18} color={C.faint} />
            </Pressable>
          ) : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, flexGrow: 0 }}>
          {FILTERS.map((f) => (
            <Chip key={f.key} label={f.label} active={filter === f.key} onPress={() => setFilter(f.key)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10, flexGrow: 0 }}>
          <Chip label="All decks" active={!deck} onPress={() => chooseDeck(null)} />
          {decks.map(([d, n]) => (
            <Chip key={d} label={`${d} · ${n}`} active={deck === d} onPress={() => chooseDeck(deck === d ? null : d)} />
          ))}
        </ScrollView>
        {topics.length > 0 && <ChipRow label="Topic" items={topics} value={topic} onChange={setTopic} />}
        {particles.length > 0 && <ChipRow label="Particle" items={particles} value={particle} onChange={setParticle} />}
        <Text style={[styles.sub, { fontSize: 12, marginBottom: 8 }]}>
          {list.length} {list.length === 1 ? 'word' : 'words'}
        </Text>
      </View>

      <FlatList
        data={list}
        initialNumToRender={15}
        windowSize={7}
        keyExtractor={(w) => w.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={[styles.sub, { textAlign: 'center', marginTop: 40 }]}>
            {data.words.length ? 'No words match.' : 'No words yet. Add some from the Add tab.'}
          </Text>
        }
        renderItem={({ item }) => {
          const status = statusOf(item);
          return (
            <Pressable
              onPress={() => setEditing(item)}
              style={({ pressed }) => [styles.card, { marginBottom: 10, padding: 16, borderRadius: 18, opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.display, fontSize: 20, lineHeight: 26, fontWeight: '700', color: C.text }}>{item.term}</Text>
                  {item.pron ? <Text style={{ fontSize: 13, color: C.faint, marginTop: 1 }}>{item.pron}</Text> : null}
                  <Text style={[styles.sub, { marginTop: 2 }]} numberOfLines={2}>
                    {item.meaning || 'No meaning yet — tap to add'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => speak(item.term)}
                  hitSlop={10}
                  style={{ paddingLeft: 12 }}
                  accessibilityLabel={`Pronounce ${item.term}`}
                >
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.primarySoft, alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="volume-medium" size={19} color={C.tint} />
                  </View>
                </Pressable>
              </View>
              <View style={[styles.row, { marginTop: 8, gap: 8 }]}>
                <Pill label={status} color={STATUS_COLOR[status]} />
                <Text style={{ fontSize: 12, color: C.faint, flexShrink: 1 }} numberOfLines={1}>
                  {item.category || item.deck} · {dueLabel(item, now)}
                  {item.reviews > 0 ? ` · ${item.reviews}× reviewed` : ''}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />

      <Modal visible={editing !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditing(null)}>
        {editing && <WordDetail key={editing.id} id={editing.id} onClose={() => setEditing(null)} />}
      </Modal>
    </SafeAreaView>
  );
}
