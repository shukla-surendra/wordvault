import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Card, Chip, Eyebrow, Text, confirm, notify } from '@/components/ui';
import { VoiceSettings } from '@/components/VoiceSettings';
import { WordDetail } from '@/components/WordDetail';
import { isDue, isMastered, isNew, newAllowance, newPool, todayStats } from '@/lib/srs';
import { deckCounts, dehydrate, sanitize, useStore } from '@/lib/store';
import { DARK_STYLES, F, useTheme, type DarkStyle, type ThemeMode } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import type { Word } from '@/lib/types';

const NEW_PER_DAY_OPTIONS = [5, 10, 20, 30, 50, 100];
const THEMES: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
];

function Stat({ value, label, color }: { value: number | string; label: string; color: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
      <Text style={{ fontFamily: F.display, fontSize: 26, fontWeight: '700', color }}>{value}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
        <Text style={{ fontSize: 12, color: c.sub, fontWeight: '600' }}>{label}</Text>
      </View>
    </View>
  );
}

/** Same word all day, a different one tomorrow; prefers words with full explanations. */
function wordOfTheDay(words: Word[], now: number): Word | undefined {
  const rich = words.filter((w) => w.senses.length > 0 && w.usage);
  const pool = rich.length ? rich : words;
  if (!pool.length) return undefined;
  const day = Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 86400000);
  return pool[(day * 2654435761) % pool.length];
}

function greeting(now: number) {
  const h = new Date(now).getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Home() {
  const { c, s } = useTheme();
  const { data, updateSettings, replaceAll } = useStore();
  const { words, settings } = data;
  const stats = todayStats(data.stats);
  const [backup, setBackup] = useState<'export' | 'restore' | null>(null);
  const [restoreText, setRestoreText] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const [now] = useNow();
  const due = words.filter((w) => isDue(w, now)).length;
  const newTotal = words.filter(isNew).length;
  const newLeft = useMemo(() => newPool(words, settings.decks).length, [words, settings.decks]);
  const newToday = Math.min(newLeft, newAllowance(settings.newPerDay, data.stats));
  const decks = useMemo(() => deckCounts(words), [words]);
  const daily = useMemo(() => wordOfTheDay(words, now), [words, now]);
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
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={[s.row, { justifyContent: 'space-between', marginBottom: 18 }]}>
          <View>
            <Text style={{ fontSize: 14, color: c.sub, fontWeight: '600' }}>{greeting(now)}</Text>
            <Text style={s.h1}>WordVault</Text>
          </View>
          {stats.streak > 0 && (
            <View style={[s.row, { gap: 6, backgroundColor: c.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: c.border }]}>
              <Ionicons name="flame" size={16} color={c.hard} />
              <Text style={{ fontWeight: '800', color: c.text, fontSize: 14 }}>{stats.streak}</Text>
            </View>
          )}
        </View>

        <LinearGradient colors={c.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 22, marginBottom: 14, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', right: -40, top: -40, width: 170, height: 170, borderRadius: 85, backgroundColor: '#FFFFFF14' }} />
          <View style={{ position: 'absolute', right: 30, bottom: -60, width: 120, height: 120, borderRadius: 60, backgroundColor: '#FFFFFF0F' }} />
          <Text style={{ color: '#FFFFFFCC', fontSize: 12, fontWeight: '800', letterSpacing: 1.4 }}>TODAY</Text>
          <Text style={{ color: '#fff', fontFamily: F.display, fontSize: 38, lineHeight: 46, fontWeight: '700', marginTop: 6 }}>
            {toStudy === 0 ? 'All caught up' : `${toStudy} to study`}
          </Text>
          <Text style={{ color: '#FFFFFFD9', fontSize: 14, marginBottom: 18 }}>
            {due} due for review · {newToday} new · {stats.reviewedToday} done today
          </Text>
          <Pressable
            onPress={() => router.navigate(words.length === 0 ? '/add' : '/review')}
            style={({ pressed }) => [s.row, { alignSelf: 'flex-start', gap: 8, backgroundColor: '#fff', borderRadius: 999, paddingVertical: 12, paddingHorizontal: 20, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
          >
            <Text style={{ color: '#3D2FB0', fontWeight: '800', fontSize: 15 }}>
              {words.length === 0 ? 'Add your first words' : toStudy ? 'Start review' : 'Practice anyway'}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#3D2FB0" />
          </Pressable>
        </LinearGradient>

        {daily && (
          <Pressable onPress={() => setOpen(daily.id)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
            <Card>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Eyebrow color={c.tint}>Word of the day</Eyebrow>
                <Ionicons name="sparkles" size={16} color={c.tint} style={{ marginBottom: 10 }} />
              </View>
              <Text style={{ fontFamily: F.display, fontSize: 28, lineHeight: 34, fontWeight: '700', color: c.text }}>{daily.term}</Text>
              {daily.pron ? <Text style={{ color: c.faint, fontSize: 14, marginTop: 2 }}>{daily.pron}</Text> : null}
              <Text style={[s.sub, { fontSize: 15, marginTop: 8, color: c.text }]} numberOfLines={3}>
                {daily.senses[0]?.meaning || daily.meaning}
              </Text>
              <Text style={{ color: c.tint, fontWeight: '700', fontSize: 13, marginTop: 12 }}>See how to use it →</Text>
            </Card>
          </Pressable>
        )}

        <Card>
          <Eyebrow>Your words</Eyebrow>
          <View style={s.row}>
            <Stat value={words.length} label="Total" color={c.text} />
            <Stat value={newTotal} label="New" color={c.new} />
            <Stat value={learning} label="Learning" color={c.hard} />
            <Stat value={mastered} label="Mastered" color={c.good} />
          </View>
          {words.length > 0 && (
            <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 14, backgroundColor: c.raised, gap: 2 }}>
              <View style={{ flex: mastered, backgroundColor: c.good }} />
              <View style={{ flex: learning, backgroundColor: c.hard }} />
              <View style={{ flex: newTotal, backgroundColor: c.new }} />
            </View>
          )}
          <Text style={[s.sub, { marginTop: 10, fontSize: 12 }]}>
            A word counts as mastered once you remember it with a gap of 3+ weeks.
          </Text>
        </Card>

        <Card>
          <Eyebrow>Settings</Eyebrow>
          <Text style={s.label}>Appearance</Text>
          <View style={[s.row, { marginBottom: 18 }]}>
            {THEMES.map((t) => (
              <Chip key={t.mode} label={t.label} active={settings.theme === t.mode} onPress={() => updateSettings({ theme: t.mode })} />
            ))}
          </View>
          <Text style={s.label}>Dark theme colours</Text>
          <View style={[s.row, { flexWrap: 'wrap', marginBottom: 6, rowGap: 8 }]}>
            {(Object.keys(DARK_STYLES) as DarkStyle[]).map((k) => (
              <Chip key={k} label={DARK_STYLES[k].label} active={settings.darkStyle === k} onPress={() => updateSettings({ darkStyle: k })} />
            ))}
          </View>
          <Text style={[s.sub, { fontSize: 12, marginBottom: 18 }]}>Used when the app is in dark mode.</Text>
          <Text style={s.label}>New words per day</Text>
          <View style={[s.row, { flexWrap: 'wrap', marginBottom: 18, rowGap: 8 }]}>
            {NEW_PER_DAY_OPTIONS.map((n) => (
              <Chip key={n} label={String(n)} active={settings.newPerDay === n} onPress={() => updateSettings({ newPerDay: n })} />
            ))}
          </View>
          <Text style={s.label}>Learn new words from</Text>
          <View style={[s.row, { flexWrap: 'wrap', marginBottom: 18, rowGap: 8 }]}>
            <Chip label="All decks" active={!settings.decks} onPress={() => updateSettings({ decks: null })} />
            {decks.map(([deck, n]) => (
              <Chip key={deck} label={`${deck} · ${n}`} active={!!settings.decks?.includes(deck)} onPress={() => toggleDeck(deck)} />
            ))}
          </View>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: c.text }}>Show meaning first</Text>
              <Text style={[s.sub, { fontSize: 12 }]}>Recall the English word from its meaning</Text>
            </View>
            <Switch
              value={settings.meaningFirst}
              onValueChange={(v) => updateSettings({ meaningFirst: v })}
              trackColor={{ true: c.primary, false: c.border }}
              thumbColor="#fff"
            />
          </View>
          <VoiceSettings />
        </Card>

        <Card>
          <Eyebrow>Backup</Eyebrow>
          <Text style={[s.sub, { marginBottom: 14 }]}>
            Your progress and the words you add are saved on this phone. Export a backup to keep them safe or move them to another phone.
          </Text>
          <View style={[s.row, { gap: 10 }]}>
            <Btn title="Export" variant="soft" onPress={() => setBackup('export')} style={{ flex: 1 }} disabled={!words.length} />
            <Btn title="Restore" variant="outline" onPress={() => setBackup('restore')} style={{ flex: 1 }} />
          </View>
        </Card>
      </ScrollView>

      <Modal visible={open !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(null)}>
        {open && <WordDetail id={open} onClose={() => setOpen(null)} />}
      </Modal>

      <Modal visible={backup !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setBackup(null)}>
        <SafeAreaView style={s.screen}>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <View style={[s.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
              <Text style={s.h1}>{backup === 'export' ? 'Export' : 'Restore'}</Text>
              <Btn title="Close" variant="outline" onPress={() => setBackup(null)} style={{ paddingVertical: 8 }} />
            </View>
            {backup === 'export' ? (
              <>
                <Text style={[s.sub, { marginBottom: 12 }]}>
                  Share this backup to yourself (email, notes, chat). To restore, paste it into Restore.
                </Text>
                <Btn title="Share backup" onPress={() => Share.share({ message: exportJson }).catch(() => {})} style={{ marginBottom: 12 }} />
                <Card>
                  <Text selectable style={{ fontSize: 11, color: c.sub, fontFamily: F.mono }} numberOfLines={30}>
                    {exportJson}
                  </Text>
                </Card>
              </>
            ) : (
              <>
                <Text style={[s.sub, { marginBottom: 12 }]}>Paste a backup you exported earlier.</Text>
                <TextInput
                  value={restoreText}
                  onChangeText={setRestoreText}
                  multiline
                  placeholder='{"version":2,...}'
                  placeholderTextColor={c.faint}
                  style={[s.input, { minHeight: 200, textAlignVertical: 'top', fontSize: 12, marginBottom: 12 }]}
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
