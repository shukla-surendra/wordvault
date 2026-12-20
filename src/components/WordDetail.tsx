import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Senses } from '@/components/Senses';
import { Sentences } from '@/components/Sentences';
import { Btn, C, Card, Field, Pill, confirm, styles } from '@/components/ui';
import { speak } from '@/lib/speak';
import { dueLabel, formatInterval, statusOf, type WordStatus } from '@/lib/srs';
import { useStore } from '@/lib/store';
import type { Word } from '@/lib/types';

const STATUS_COLOR: Record<WordStatus, string> = { new: C.new, learning: C.hard, mastered: C.good };

function Header({ left, right }: { left: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 }]}>
      {left}
      {right}
    </View>
  );
}

function IconButton({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityLabel={label} style={({ pressed }) => ({ padding: 6, opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={icon} size={26} color={C.sub} />
    </Pressable>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <Text style={{ fontSize: 12, fontWeight: '800', color: C.faint, letterSpacing: 1, marginBottom: 10 }}>{children.toUpperCase()}</Text>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ fontSize: 17, fontWeight: '800', color: C.text }}>{value}</Text>
      <Text style={{ fontSize: 12, color: C.sub, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

/** Read-only view of a word, with an Edit mode for changing it. */
function WordView({ word, onClose, onEdit }: { word: Word; onClose: () => void; onEdit: () => void }) {
  const status = statusOf(word);
  const heading = [word.deck, word.category].filter(Boolean).join(' · ');
  return (
    <SafeAreaView style={styles.screen}>
      <Header
        left={<IconButton icon="close" label="Close" onPress={onClose} />}
        right={<Btn title="Edit" variant="soft" onPress={onEdit} style={{ paddingVertical: 8, paddingHorizontal: 16 }} />}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: 4 }]}>
        {/* The word itself */}
        <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: C.faint, letterSpacing: 1, textAlign: 'center' }}>{heading.toUpperCase()}</Text>
          <Text style={{ fontSize: 34, fontWeight: '800', color: C.text, textAlign: 'center', marginTop: 10 }}>{word.term}</Text>
          <Pressable
            onPress={() => speak(word.term)}
            accessibilityLabel={`Pronounce ${word.term}`}
            style={({ pressed }) => [
              styles.row,
              { gap: 8, marginTop: 14, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, backgroundColor: C.primarySoft, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="volume-high" size={20} color={C.primary} />
            <Text style={{ fontSize: 16, color: C.primary, fontWeight: '600' }}>{word.pron || 'Listen'}</Text>
          </Pressable>
          <View style={[styles.row, { gap: 8, marginTop: 16 }]}>
            <Pill label={status} color={STATUS_COLOR[status]} />
            {word.particle ? <Pill label={`particle: ${word.particle}`} color={C.easy} /> : null}
          </View>
        </Card>

        {word.senses.length > 0 ? (
          <Card>
            <SectionTitle>{word.senses.length > 1 ? `${word.senses.length} ways to use it` : 'Meaning and use'}</SectionTitle>
            <Senses senses={word.senses} usage={word.usage} />
          </Card>
        ) : (
          <>
            <Card>
              <SectionTitle>Meaning</SectionTitle>
              {word.meaning ? (
                <Text style={{ fontSize: 18, lineHeight: 26, color: C.text }}>{word.meaning}</Text>
              ) : (
                <Pressable onPress={onEdit}>
                  <Text style={{ fontSize: 16, color: C.faint, fontStyle: 'italic' }}>No meaning yet. Tap to add one.</Text>
                </Pressable>
              )}
            </Card>

            <Card>
              <SectionTitle>Use it in a sentence</SectionTitle>
              {word.example ? (
                <>
                  <Sentences text={word.example} />
                  <Text style={[styles.sub, { fontSize: 12, marginTop: 10 }]}>Tap a sentence to hear it, then say it aloud.</Text>
                </>
              ) : (
                <Pressable onPress={onEdit}>
                  <Text style={{ fontSize: 16, color: C.faint, fontStyle: 'italic' }}>No sentences yet. Tap to write your own.</Text>
                </Pressable>
              )}
            </Card>

          </>
        )}

        <Card>
          <SectionTitle>Your progress</SectionTitle>
          <View style={styles.row}>
            <Fact label="Reviewed" value={`${word.reviews}×`} />
            <Fact label="Next review" value={dueLabel(word)} />
            <Fact label="Gap" value={word.lastReviewed === null ? '–' : formatInterval(word.interval)} />
            <Fact label="Forgotten" value={`${word.lapses}×`} />
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function WordEdit({ word, onDone, onClose }: { word: Word; onDone: () => void; onClose: () => void }) {
  const { updateWord, deleteWord, resetWord } = useStore();
  const [term, setTerm] = useState(word.term);
  const [meaning, setMeaning] = useState(word.meaning);
  const [example, setExample] = useState(word.example);

  const save = () => {
    updateWord(word.id, { term, meaning, example });
    onDone();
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
      onDone();
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Header
        left={<Btn title="Cancel" variant="outline" onPress={onDone} style={{ paddingVertical: 8, paddingHorizontal: 14 }} />}
        right={<Btn title="Save" onPress={save} disabled={!term.trim()} style={{ paddingVertical: 8, paddingHorizontal: 18 }} />}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: 4 }]} keyboardShouldPersistTaps="handled">
          <Text style={[styles.h1, { marginBottom: 16 }]}>Edit word</Text>
          <Field label="Word or phrase" value={term} onChangeText={setTerm} autoCapitalize="none" />
          <Field label="Meaning" value={meaning} onChangeText={setMeaning} multiline />
          <Field label="Example sentences (one per line)" value={example} onChangeText={setExample} multiline style={{ minHeight: 130 }} />
          <View style={[styles.row, { gap: 10, marginTop: 8 }]}>
            <Btn title="Reset progress" variant="soft" onPress={reset} style={{ flex: 1 }} />
            <Btn title="Delete" variant="danger" onPress={remove} style={{ flex: 1 }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Shows the word read-only; switches to text boxes only after "Edit". */
export function WordDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useStore();
  const [editing, setEditing] = useState(false);
  const word = data.words.find((w) => w.id === id); // live, so saved edits show at once
  if (!word) return null;
  return editing ? (
    <WordEdit key={word.id} word={word} onDone={() => setEditing(false)} onClose={onClose} />
  ) : (
    <WordView word={word} onClose={onClose} onEdit={() => setEditing(true)} />
  );
}
