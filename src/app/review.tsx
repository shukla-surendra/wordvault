import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Senses } from '@/components/Senses';
import { Sentences } from '@/components/Sentences';
import { Btn, C, Card, styles } from '@/components/ui';
import { buildQueue, formatInterval, isDue, isNew, newAllowance, newPool, nextState, randomSample } from '@/lib/srs';
import { speak } from '@/lib/speak';
import { useStore } from '@/lib/store';
import { useNow } from '@/lib/useNow';
import type { Grade, Word } from '@/lib/types';

type Session = { queue: string[]; mode: 'study' | 'practice'; done: number; total: number };

const GRADES: { grade: Grade; label: string; color: string }[] = [
  { grade: 0, label: 'Again', color: C.again },
  { grade: 1, label: 'Hard', color: C.hard },
  { grade: 2, label: 'Good', color: C.good },
  { grade: 3, label: 'Easy', color: C.easy },
];

function Flashcard({ word, revealed, meaningFirst, onReveal }: { word: Word; revealed: boolean; meaningFirst: boolean; onReveal: () => void }) {
  const front = meaningFirst ? word.senses[0]?.meaning || word.meaning || '(no meaning yet)' : word.term;
  const back = meaningFirst ? word.term : word.meaning;
  const showTermSpeaker = !meaningFirst || revealed;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
    <Pressable onPress={onReveal} style={{ flexGrow: 1 }}>
      <Card style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20, paddingTop: 44, minHeight: 320 }}>
        <Text style={{ position: 'absolute', top: 14, left: 16, color: C.faint, fontWeight: '700', fontSize: 12 }}>
          {isNew(word) ? <Text style={{ color: C.new }}>NEW · </Text> : null}
          {word.deck.toUpperCase()}
          {word.reviews > 0 ? ` · ${word.reviews}× REVIEWED` : ''}
        </Text>
        {showTermSpeaker && (
          <Pressable onPress={() => speak(word.term)} hitSlop={12} style={{ position: 'absolute', top: 12, right: 14 }} accessibilityLabel="Pronounce">
            <Ionicons name="volume-high" size={26} color={C.primary} />
          </Pressable>
        )}
        <Text style={{ fontSize: meaningFirst ? 22 : 32, fontWeight: '800', color: C.text, textAlign: 'center' }}>{front}</Text>
        {showTermSpeaker && !meaningFirst && word.pron ? (
          <Text style={{ fontSize: 16, color: C.sub, marginTop: 8, textAlign: 'center' }}>{word.pron}</Text>
        ) : null}
        {revealed ? (
          <View style={{ marginTop: 22, alignItems: 'center', width: '100%' }}>
            <View style={{ height: 1, backgroundColor: C.border, width: '60%', marginBottom: 22 }} />
            {word.senses.length > 0 ? (
              <>
                {meaningFirst && <Text style={{ fontSize: 30, fontWeight: '800', color: C.text, textAlign: 'center' }}>{word.term}</Text>}
                {meaningFirst && word.pron ? <Text style={{ fontSize: 16, color: C.sub, marginTop: 8, marginBottom: 14 }}>{word.pron}</Text> : null}
                <Senses senses={word.senses} usage={word.usage} />
              </>
            ) : (
              <>
                <Text style={{ fontSize: meaningFirst ? 30 : 20, fontWeight: meaningFirst ? '800' : '500', color: C.text, textAlign: 'center' }}>
                  {back || <Text style={{ color: C.faint, fontStyle: 'italic' }}>No meaning added yet — edit it in Words.</Text>}
                </Text>
                {meaningFirst && word.pron ? <Text style={{ fontSize: 16, color: C.sub, marginTop: 8 }}>{word.pron}</Text> : null}
                {word.example ? (
                  <View style={{ marginTop: 18, width: '100%' }}>
                    <Sentences text={word.example} />
                  </View>
                ) : null}
              </>
            )}
          </View>
        ) : (
          <Text style={{ color: C.faint, marginTop: 28 }}>Think of the {meaningFirst ? 'word' : 'meaning'}, then tap to check</Text>
        )}
      </Card>
    </Pressable>
    </ScrollView>
  );
}

export default function Review() {
  const { data, gradeWord, countPractice } = useStore();
  const { words, settings } = data;
  const [session, setSession] = useState<Session | null>(null);
  const [revealed, setRevealed] = useState(false);

  const byId = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const [now, refreshNow] = useNow();
  const dueCount = words.filter((w) => isDue(w, now)).length;
  const newLeft = useMemo(() => newPool(words, settings.decks).length, [words, settings.decks]);
  const newToday = Math.min(newLeft, newAllowance(settings.newPerDay, data.stats));

  const start = (mode: Session['mode'], queue: string[]) => {
    setRevealed(false);
    refreshNow();
    setSession({ mode, queue, done: 0, total: queue.length });
  };

  // Ignore ids of words deleted mid-session.
  const queue = session ? session.queue.filter((id) => byId.has(id)) : [];
  const current = queue.length ? byId.get(queue[0]) : undefined;

  const answer = (grade: Grade) => {
    if (!session || !current) return;
    if (session.mode === 'study') gradeWord(current.id, grade);
    else countPractice(current.id);
    setRevealed(false);
    setSession((s) => {
      if (!s) return s;
      const rest = s.queue.filter((id) => id !== current.id && byId.has(id));
      return { ...s, queue: grade === 0 ? [...rest, current.id] : rest, done: s.done + (grade === 0 ? 0 : 1) };
    });
  };

  // ---------- In a session ----------
  if (session && current) {
    const progress = session.total ? session.done / session.total : 0;
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={{ flex: 1, padding: 16 }}>
          <View style={[styles.row, { marginBottom: 12 }]}>
            <Pressable onPress={() => { setSession(null); refreshNow(); }} hitSlop={10} accessibilityLabel="End session">
              <Ionicons name="close" size={26} color={C.sub} />
            </Pressable>
            <View style={{ flex: 1, height: 8, backgroundColor: C.border, borderRadius: 4, marginHorizontal: 12, overflow: 'hidden' }}>
              <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: C.good }} />
            </View>
            <Text style={{ color: C.sub, fontWeight: '600' }}>{queue.length} left</Text>
          </View>

          <Flashcard word={current} revealed={revealed} meaningFirst={settings.meaningFirst} onReveal={() => setRevealed(true)} />

          {!revealed ? (
            <Btn title="Show answer" onPress={() => setRevealed(true)} />
          ) : session.mode === 'study' ? (
            <View style={[styles.row, { gap: 8 }]}>
              {GRADES.map(({ grade, label, color }) => (
                <Btn
                  key={grade}
                  title={label}
                  subtitle={grade === 0 ? 'again soon' : formatInterval(nextState(current, grade).interval)}
                  color={color}
                  onPress={() => answer(grade)}
                  style={{ flex: 1, paddingHorizontal: 4 }}
                />
              ))}
            </View>
          ) : (
            <View style={[styles.row, { gap: 10 }]}>
              <Btn title="Didn't know" color={C.again} onPress={() => answer(0)} style={{ flex: 1 }} />
              <Btn title="Knew it" color={C.good} onPress={() => answer(2)} style={{ flex: 1 }} />
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  // ---------- Start / finished screen ----------
  const finished = session !== null;
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.h1}>Review</Text>
        <Text style={[styles.sub, { marginBottom: 18 }]}>
          Words you find hard come back sooner; words you know well wait longer.
        </Text>

        {finished && (
          <Card style={{ alignItems: 'center' }}>
            <Text style={{ fontSize: 44 }}>🎉</Text>
            <Text style={[styles.h2, { marginTop: 6 }]}>Session complete</Text>
            <Text style={styles.sub}>You went through {session.total} words.</Text>
          </Card>
        )}

        {words.length === 0 ? (
          <Card>
            <Text style={styles.h2}>No words yet</Text>
            <Text style={[styles.sub, { marginBottom: 12 }]}>Add words or paste your list to start revising.</Text>
            <Btn title="Add words" onPress={() => router.navigate('/add')} />
          </Card>
        ) : dueCount + newToday > 0 ? (
          <Card>
            <Text style={styles.h2}>Ready to study</Text>
            <Text style={[styles.sub, { marginBottom: 14 }]}>
              {dueCount} due for review · {newToday} new {newToday === 1 ? 'word' : 'words'}
            </Text>
            <Btn title={`Start (${dueCount + newToday})`} onPress={() => start('study', buildQueue(words, newToday, settings.decks))} />
          </Card>
        ) : (
          <Card>
            <Text style={styles.h2}>All caught up for today</Text>
            <Text style={styles.sub}>Come back tomorrow, or keep going below.</Text>
          </Card>
        )}

        {words.length > 0 && (
          <Card>
            <Text style={styles.h2}>Want more?</Text>
            {newLeft > newToday && (
              <Btn
                title={`Learn ${Math.min(10, newLeft - newToday)} extra new ${newLeft - newToday === 1 ? 'word' : 'words'}`}
                variant="soft"
                onPress={() => start('study', buildQueue(words, newToday + 10, settings.decks))}
                style={{ marginBottom: 10 }}
              />
            )}
            <Btn title="Practice 20 random words" variant="outline" onPress={() => start('practice', randomSample(words, 20))} />
            <Text style={[styles.sub, { fontSize: 12, marginTop: 8 }]}>Practice mode does not change your review schedule.</Text>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
