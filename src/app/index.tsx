import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, C, Card, Chip, confirm, notify, styles } from '@/components/ui';
import { VoiceSettings } from '@/components/VoiceSettings';
import { isDue, isMastered, isNew, newAllowance, newPool, todayStats } from '@/lib/srs';
import { deckCounts, dehydrate, sanitize, useStore } from '@/lib/store';
import { useNow } from '@/lib/useNow';

const NEW_PER_DAY_OPTIONS = [5, 10, 20, 30, 50, 100];

function Stat({ value, label, color }: { value: number | string; label: string; color: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 6 }}>
      <Text style={{ fontSize: 28, fontWeight: '800', color }}>{value}</Text>
      <Text style={{ fontSize: 12, color: C.sub, marginTop: 2, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

export default function Home() {
  const { data, updateSettings, replaceAll } = useStore();
  const { words, settings } = data;
  const stats = todayStats(data.stats);
  const [backup, setBackup] = useState<'export' | 'restore' | null>(null);
  const [restoreText, setRestoreText] = useState('');

  const [now] = useNow();
  const due = words.filter((w) => isDue(w, now)).length;
  const newTotal = words.filter(isNew).length;
  const newLeft = useMemo(() => newPool(words, settings.decks).length, [words, settings.decks]);
  const newToday = Math.min(newLeft, newAllowance(settings.newPerDay, data.stats));
  const decks = useMemo(() => deckCounts(words), [words]);
  const toggleDeck = (deck: string) => {
    const cur = settings.decks ?? [];
    const next = cur.includes(deck) ? cur.filter((d) => d !== deck) : [...cur, deck];
    updateSettings({ decks: next.length ? next : null });
  };
  const mastered = words.filter(isMastered).length;
  const learning = words.length - newTotal - mastered;
  const toStudy = due + newToday;

  const exportJson = backup === 'export' ? JSON.stringify(dehydrate(data)) : '';

  const doRestore = async () => {
    let parsed = null;
    try {
      parsed = sanitize(JSON.parse(restoreText));
    } catch {}
    if (!parsed) return notify('That does not look like a WordVault backup.');
    const ok = await confirm('Restore this backup?', 'Your current progress and your own words will be replaced by the backup.', 'Restore');
    if (!ok) return;
    replaceAll(parsed);
    setRestoreText('');
    setBackup(null);
    notify('Backup restored', `${parsed.userWords.length} of your own words and ${Object.keys(parsed.progress).length} studied built-in words loaded.`);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.h1}>WordVault</Text>
        <Text style={[styles.sub, { marginBottom: 18 }]}>
          {stats.streak > 0 ? `🔥 ${stats.streak}-day streak · ` : ''}
          {stats.reviewedToday} reviewed today
        </Text>

        <Card style={{ backgroundColor: C.primary }}>
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600', opacity: 0.85 }}>Today</Text>
          <Text style={{ color: '#fff', fontSize: 34, fontWeight: '800', marginVertical: 4 }}>
            {toStudy === 0 ? 'All caught up 🎉' : `${toStudy} to study`}
          </Text>
          <Text style={{ color: '#fff', opacity: 0.85, marginBottom: 14 }}>
            {due} due for review · {newToday} new
          </Text>
          <Btn
            title={words.length === 0 ? 'Add your first words' : toStudy ? 'Start review' : 'Practice anyway'}
            onPress={() => router.navigate(words.length === 0 ? '/add' : '/review')}
            variant="soft"
            style={{ backgroundColor: '#fff' }}
          />
        </Card>

        <Card>
          <Text style={styles.h2}>Your words</Text>
          <View style={styles.row}>
            <Stat value={words.length} label="Total" color={C.text} />
            <Stat value={newTotal} label="New" color={C.new} />
            <Stat value={learning} label="Learning" color={C.hard} />
            <Stat value={mastered} label="Mastered" color={C.good} />
          </View>
          {words.length > 0 && (
            <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 12, backgroundColor: C.border }}>
              <View style={{ flex: mastered, backgroundColor: C.good }} />
              <View style={{ flex: learning, backgroundColor: C.hard }} />
              <View style={{ flex: newTotal, backgroundColor: C.new }} />
            </View>
          )}
          <Text style={[styles.sub, { marginTop: 10, fontSize: 12 }]}>
            A word counts as mastered once you remember it with a gap of 3+ weeks.
          </Text>
        </Card>

        <Card>
          <Text style={styles.h2}>Settings</Text>
          <Text style={styles.label}>New words per day</Text>
          <View style={[styles.row, { flexWrap: 'wrap', marginBottom: 16, rowGap: 8 }]}>
            {NEW_PER_DAY_OPTIONS.map((n) => (
              <Chip key={n} label={String(n)} active={settings.newPerDay === n} onPress={() => updateSettings({ newPerDay: n })} />
            ))}
          </View>
          <Text style={styles.label}>Learn new words from</Text>
          <View style={[styles.row, { flexWrap: 'wrap', marginBottom: 16, rowGap: 8 }]}>
            <Chip label="All decks" active={!settings.decks} onPress={() => updateSettings({ decks: null })} />
            {decks.map(([deck, n]) => (
              <Chip key={deck} label={`${deck} · ${n}`} active={!!settings.decks?.includes(deck)} onPress={() => toggleDeck(deck)} />
            ))}
          </View>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: C.text }}>Show meaning first</Text>
              <Text style={[styles.sub, { fontSize: 12 }]}>Recall the English word from its meaning</Text>
            </View>
            <Switch
              value={settings.meaningFirst}
              onValueChange={(v) => updateSettings({ meaningFirst: v })}
              trackColor={{ true: C.primary, false: C.border }}
            />
          </View>
          <VoiceSettings />
        </Card>

        <Card>
          <Text style={styles.h2}>Backup</Text>
          <Text style={[styles.sub, { marginBottom: 12 }]}>
            Your progress and the words you add are saved on this phone. Export a backup to keep them safe or move them to another phone.
          </Text>
          <View style={[styles.row, { gap: 10 }]}>
            <Btn title="Export" variant="soft" onPress={() => setBackup('export')} style={{ flex: 1 }} disabled={!words.length} />
            <Btn title="Restore" variant="outline" onPress={() => setBackup('restore')} style={{ flex: 1 }} />
          </View>
        </Card>
      </ScrollView>

      <Modal visible={backup !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setBackup(null)}>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
              <Text style={styles.h1}>{backup === 'export' ? 'Export' : 'Restore'}</Text>
              <Btn title="Close" variant="outline" onPress={() => setBackup(null)} style={{ paddingVertical: 8 }} />
            </View>
            {backup === 'export' ? (
              <>
                <Text style={[styles.sub, { marginBottom: 12 }]}>
                  Share this backup to yourself (email, notes, chat). To restore, paste it into Restore.
                </Text>
                <Btn title="Share backup" onPress={() => Share.share({ message: exportJson }).catch(() => {})} style={{ marginBottom: 12 }} />
                <Card>
                  <Text selectable style={{ fontSize: 11, color: C.sub, fontFamily: 'monospace' }} numberOfLines={30}>
                    {exportJson}
                  </Text>
                </Card>
              </>
            ) : (
              <>
                <Text style={[styles.sub, { marginBottom: 12 }]}>Paste a backup you exported earlier.</Text>
                <TextInput
                  value={restoreText}
                  onChangeText={setRestoreText}
                  multiline
                  placeholder='{"version":1,"words":[...]}'
                  placeholderTextColor={C.faint}
                  style={[styles.input, { minHeight: 200, textAlignVertical: 'top', fontSize: 12, marginBottom: 12 }]}
                />
                <Btn title="Restore backup" onPress={doRestore} disabled={!restoreText.trim()} />
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
