import Ionicons from '@expo/vector-icons/Ionicons';
import * as Speech from 'expo-speech';
import { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, C, Chip, Field, Pill, confirm, styles } from '@/components/ui';
import { dueLabel, isDue, statusOf, type WordStatus } from '@/lib/srs';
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
const STATUS_COLOR: Record<WordStatus, string> = { new: C.new, learning: C.hard, mastered: C.good };

function WordEditor({ word, onClose }: { word: Word; onClose: () => void }) {
  const { updateWord, deleteWord, resetWord } = useStore();
  const [term, setTerm] = useState(word.term);
  const [meaning, setMeaning] = useState(word.meaning);
  const [example, setExample] = useState(word.example);

  const save = () => {
    updateWord(word.id, { term, meaning, example });
    onClose();
  };
  const remove = async () => {
    if (await confirm('Delete word?', `"${word.term}" will be removed.`, 'Delete')) {
      deleteWord(word.id);
      onClose();
    }
  };
  const reset = async () => {
    if (await confirm('Reset progress?', `"${word.term}" will be treated as a new word again.`, 'Reset')) {
      resetWord(word.id);
      onClose();
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 16 }]}>
            <Text style={styles.h1}>Edit word</Text>
            <Btn title="Cancel" variant="outline" onPress={onClose} style={{ paddingVertical: 8 }} />
          </View>
          <Field label="Word or phrase" value={term} onChangeText={setTerm} autoCapitalize="none" />
          <Field label="Meaning" value={meaning} onChangeText={setMeaning} multiline />
          <Field label="Example sentence" value={example} onChangeText={setExample} multiline />
          <Text style={[styles.sub, { marginBottom: 16, fontSize: 13 }]}>
            Status: {statusOf(word)} · next review {dueLabel(word)} · forgotten {word.lapses}×
          </Text>
          <Btn title="Save" onPress={save} disabled={!term.trim()} style={{ marginBottom: 10 }} />
          <View style={[styles.row, { gap: 10 }]}>
            <Btn title="Reset progress" variant="soft" onPress={reset} style={{ flex: 1 }} />
            <Btn title="Delete" variant="danger" onPress={remove} style={{ flex: 1 }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default function Words() {
  const { data } = useStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [deck, setDeck] = useState<string | null>(null);
  const decks = useMemo(() => deckCounts(data.words), [data.words]);
  const [editing, setEditing] = useState<Word | null>(null);

  const [now] = useNow();
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.words
      .filter((w) => {
        if (deck && w.deck !== deck) return false;
        if (filter === 'due' && !isDue(w, now)) return false;
        if (filter !== 'all' && filter !== 'due' && statusOf(w) !== filter) return false;
        return !q || w.term.toLowerCase().includes(q) || w.meaning.toLowerCase().includes(q);
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [data.words, query, filter, deck, now]);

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
            style={{ flex: 1, paddingVertical: 11, paddingHorizontal: 8, fontSize: 16, color: C.text }}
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
          <Chip label="All decks" active={!deck} onPress={() => setDeck(null)} />
          {decks.map(([d, n]) => (
            <Chip key={d} label={`${d} · ${n}`} active={deck === d} onPress={() => setDeck(deck === d ? null : d)} />
          ))}
        </ScrollView>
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
              style={({ pressed }) => [styles.card, { marginBottom: 10, padding: 14, opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: C.text }}>{item.term}</Text>
                  <Text style={[styles.sub, { marginTop: 2 }]} numberOfLines={2}>
                    {item.meaning || 'No meaning yet — tap to add'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => Speech.speak(item.term, { language: 'en-US', rate: 0.9 })}
                  hitSlop={10}
                  style={{ paddingLeft: 12 }}
                  accessibilityLabel={`Pronounce ${item.term}`}
                >
                  <Ionicons name="volume-medium-outline" size={22} color={C.primary} />
                </Pressable>
              </View>
              <View style={[styles.row, { marginTop: 8, gap: 8 }]}>
                <Pill label={status} color={STATUS_COLOR[status]} />
                <Text style={{ fontSize: 12, color: C.faint, flexShrink: 1 }} numberOfLines={1}>
                  {item.deck} · {dueLabel(item, now)}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />

      <Modal visible={editing !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditing(null)}>
        {editing && <WordEditor key={editing.id} word={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </SafeAreaView>
  );
}
