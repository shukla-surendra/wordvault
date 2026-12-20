import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Card, Chip, Field, Text, notify } from '@/components/ui';
import { useTheme } from '@/lib/theme';
import { parseBulk } from '@/lib/parse';
import { normalizeTerm, useStore } from '@/lib/store';

const SAMPLE = `resilient - able to recover quickly from difficulties
break the ice: to start a conversation | She told a joke to break the ice.
ubiquitous = found everywhere
serendipity`;

export default function Add() {
  const { c: C, s: styles } = useTheme();
  const { data, addWords } = useStore();
  const [mode, setMode] = useState<'single' | 'bulk'>('single');

  // Single word
  const [term, setTerm] = useState('');
  const [meaning, setMeaning] = useState('');
  const [example, setExample] = useState('');
  const [lastAdded, setLastAdded] = useState('');
  const termRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Bulk
  const [bulk, setBulk] = useState('');
  const parsed = useMemo(() => parseBulk(bulk), [bulk]);
  const existing = useMemo(() => new Set(data.words.map((w) => normalizeTerm(w.term))), [data.words]);
  const dupes = parsed.filter((p) => existing.has(normalizeTerm(p.term))).length;

  const isDuplicate = term.trim() !== '' && existing.has(normalizeTerm(term));

  const saveSingle = () => {
    const { added } = addWords([{ term, meaning, example }]);
    if (!added) return notify('Already in your list', `"${term.trim()}" is already saved.`);
    setLastAdded(term.trim());
    setTerm('');
    setMeaning('');
    setExample('');
    termRef.current?.focus();
  };

  const importBulk = () => {
    const { added, skipped } = addWords(parsed);
    notify(`Added ${added} ${added === 1 ? 'word' : 'words'}`, skipped ? `${skipped} skipped (already in your list or repeated).` : undefined);
    if (added) setBulk('');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.h1}>Add words</Text>
          <View style={[styles.row, { marginVertical: 14 }]}>
            <Chip label="One word" active={mode === 'single'} onPress={() => setMode('single')} />
            <Chip label="Paste a list" active={mode === 'bulk'} onPress={() => setMode('bulk')} />
          </View>

          {mode === 'single' ? (
            <Card>
              <Field
                ref={termRef}
                label="Word or phrase *"
                value={term}
                onChangeText={setTerm}
                placeholder="e.g. resilient"
                autoCapitalize="none"
                returnKeyType="next"
              />
              {isDuplicate && <Text style={{ color: C.hard, marginTop: -8, marginBottom: 10, fontSize: 13 }}>Already in your list.</Text>}
              <Field label="Meaning" value={meaning} onChangeText={setMeaning} placeholder="What it means (any language)" multiline />
              <Field label="Example sentence" value={example} onChangeText={setExample} placeholder="Optional" multiline />
              <Btn title="Save word" onPress={saveSingle} disabled={!term.trim() || isDuplicate} />
              {lastAdded ? <Text style={[styles.sub, { textAlign: 'center', marginTop: 10 }]}>✓ Added “{lastAdded}”</Text> : null}
            </Card>
          ) : (
            <>
              <Card>
                <Text style={styles.h2}>Paste your notes</Text>
                <Text style={[styles.sub, { marginBottom: 10 }]}>
                  One word or phrase per line. Separate the meaning with “ - ”, “:”, “=” or a tab. Add an example after “ | ”.
                </Text>
                <TextInput
                  value={bulk}
                  onChangeText={setBulk}
                  multiline
                  placeholder={SAMPLE}
                  placeholderTextColor={C.faint}
                  selectionColor={C.tint}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, { minHeight: 200, textAlignVertical: 'top', fontSize: 15, marginBottom: 12 }]}
                />
                <Btn
                  title={parsed.length ? `Import ${parsed.length - dupes} ${parsed.length - dupes === 1 ? 'word' : 'words'}` : 'Import'}
                  onPress={importBulk}
                  disabled={parsed.length - dupes <= 0}
                />
                {!bulk && <Btn title="Try with sample text" variant="outline" onPress={() => setBulk(SAMPLE)} style={{ marginTop: 10 }} />}
              </Card>

              {parsed.length > 0 && (
                <Card>
                  <Text style={styles.h2}>
                    Preview · {parsed.length} found{dupes ? ` · ${dupes} already saved` : ''}
                  </Text>
                  {parsed.slice(0, 8).map((p, i) => {
                    const dup = existing.has(normalizeTerm(p.term));
                    return (
                      <View key={i} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.border, opacity: dup ? 0.45 : 1 }}>
                        <Text style={{ fontWeight: '700', color: C.text, fontSize: 15 }}>
                          {p.term}
                          {dup ? '  (already saved)' : ''}
                        </Text>
                        {p.meaning ? <Text style={styles.sub}>{p.meaning}</Text> : <Text style={[styles.sub, { color: C.faint }]}>no meaning</Text>}
                        {p.example ? <Text style={[styles.sub, { fontStyle: 'italic' }]}>“{p.example}”</Text> : null}
                      </View>
                    );
                  })}
                  {parsed.length > 8 && <Text style={[styles.sub, { marginTop: 6 }]}>…and {parsed.length - 8} more</Text>}
                </Card>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
