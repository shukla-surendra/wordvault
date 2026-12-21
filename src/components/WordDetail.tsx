import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Extras } from '@/components/Extras';
import { Senses } from '@/components/Senses';
import { Sentences } from '@/components/Sentences';
import { Btn, Card, Eyebrow, Field, Text, confirm } from '@/components/ui';
import { speak } from '@/lib/speak';
import { dueLabel, formatInterval, statusOf } from '@/lib/srs';
import { useStore } from '@/lib/store';
import { F, useTheme } from '@/lib/theme';
import type { Word } from '@/lib/types';

function Header({ left, right }: { left: React.ReactNode; right?: React.ReactNode }) {
  const { s } = useTheme();
  return (
    <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 }]}>
      {left}
      {right}
    </View>
  );
}

function IconButton({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityLabel={label}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons name={icon} size={22} color={c.sub} />
    </Pressable>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ fontFamily: F.display, fontSize: 20, fontWeight: '700', color: c.text }}>{value}</Text>
      <Text style={{ fontSize: 11, color: c.sub, marginTop: 2, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

const STATUS_LABEL = { new: 'New', learning: 'Learning', mastered: 'Mastered' } as const;

/** Read-only view of a word, with an Edit mode for changing it. */
function WordView({ word, onClose, onEdit }: { word: Word; onClose: () => void; onEdit: () => void }) {
  const { c, s } = useTheme();
  const status = statusOf(word);
  const heading = [word.deck, word.category].filter(Boolean).join(' · ');
  return (
    <SafeAreaView style={s.screen}>
      <Header
        left={<IconButton icon="close" label="Close" onPress={onClose} />}
        right={<Btn title="Edit" variant="soft" onPress={onEdit} style={{ paddingVertical: 8, paddingHorizontal: 18 }} />}
      />
      <ScrollView contentContainerStyle={[s.content, { paddingTop: 4 }]}>
        {/* The word itself */}
        <View style={{ borderRadius: 20, paddingVertical: 16, paddingHorizontal: 18, marginBottom: 12, alignItems: 'center', backgroundColor: c.primarySoft }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: c.tint, letterSpacing: 1.2, textAlign: 'center' }}>{heading.toUpperCase()}</Text>
          <Text style={{ fontFamily: F.display, fontSize: 28, lineHeight: 34, fontWeight: '600', color: c.text, textAlign: 'center', marginTop: 6 }}>
            {word.term}
          </Text>
          <Pressable
            onPress={() => speak(word.term)}
            accessibilityLabel={`Pronounce ${word.term}`}
            style={({ pressed }) => [
              s.row,
              { gap: 6, marginTop: 10, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.card, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="volume-high" size={16} color={c.tint} />
            <Text style={{ fontSize: 14, color: c.text, fontWeight: '500' }}>{word.pron || 'Listen'}</Text>
          </Pressable>
          <View style={[s.row, { gap: 8, marginTop: 10 }]}>
            <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: c.card }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: c.sub, letterSpacing: 0.8 }}>{STATUS_LABEL[status].toUpperCase()}</Text>
            </View>
            {word.particle ? (
              <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: c.card }}>
                <Text style={{ fontSize: 10, fontWeight: '700', color: c.sub, letterSpacing: 0.8 }}>PARTICLE: {word.particle.toUpperCase()}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {word.senses.length > 0 ? (
          <>
            <Card>
              <Eyebrow>{word.senses.length > 1 ? `${word.senses.length} ways to use it` : 'Meaning and use'}</Eyebrow>
              <Senses senses={word.senses} usage={word.usage} />
            </Card>
            {word.extra ? <Extras extra={word.extra} /> : null}
          </>
        ) : (
          <>
            <Card>
              <Eyebrow>Meaning</Eyebrow>
              {word.meaning ? (
                <Text style={{ fontSize: 18, lineHeight: 26, color: c.text, fontWeight: '500' }}>{word.meaning}</Text>
              ) : (
                <Pressable onPress={onEdit}>
                  <Text style={{ fontSize: 16, color: c.faint, fontStyle: 'italic' }}>No meaning yet. Tap to add one.</Text>
                </Pressable>
              )}
            </Card>

            <Card>
              <Eyebrow>Use it in a sentence</Eyebrow>
              {word.example ? (
                <>
                  <Sentences text={word.example} />
                  <Text style={[s.sub, { fontSize: 12, marginTop: 10 }]}>Tap a sentence to hear it, then say it aloud.</Text>
                </>
              ) : (
                <Pressable onPress={onEdit}>
                  <Text style={{ fontSize: 16, color: c.faint, fontStyle: 'italic' }}>No sentences yet. Tap to write your own.</Text>
                </Pressable>
              )}
            </Card>
          </>
        )}

        <Card>
          <Eyebrow>Your progress</Eyebrow>
          <View style={s.row}>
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
  const { s } = useTheme();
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
    <SafeAreaView style={s.screen}>
      <Header
        left={<Btn title="Cancel" variant="outline" onPress={onDone} style={{ paddingVertical: 8, paddingHorizontal: 14 }} />}
        right={<Btn title="Save" onPress={save} disabled={!term.trim()} style={{ paddingVertical: 8, paddingHorizontal: 18 }} />}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.content, { paddingTop: 4 }]} keyboardShouldPersistTaps="handled">
          <Text style={[s.h1, { marginBottom: 16 }]}>Edit word</Text>
          <Field label="Word or phrase" value={term} onChangeText={setTerm} autoCapitalize="none" />
          <Field label="Meaning" value={meaning} onChangeText={setMeaning} multiline />
          <Field label="Example sentences (one per line)" value={example} onChangeText={setExample} multiline style={{ minHeight: 130 }} />
          <View style={[s.row, { gap: 10, marginTop: 8 }]}>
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
