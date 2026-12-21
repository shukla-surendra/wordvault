import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MY_DECK, SEED, SEED_BY_ID, isSeedId, normalizeTerm, seedId } from './seed';
import { setSpeechPreferences } from './speak';
import { applyGrade, dayKey, isNew, todayStats } from './srs';
import type { AppData, Grade, NewWordInput, Persisted, Progress, Settings, Stats, Word } from './types';

export { normalizeTerm } from './seed';

const KEY = 'wordvault:v2';
const OLD_KEY = 'wordvault:v1';

const defaultSettings = (): Settings => ({ newPerDay: 20, meaningFirst: false, decks: null, voice: null, slowSpeech: false, theme: 'system', darkStyle: 'violet' });
const defaultStats = (): Stats => ({ day: dayKey(), newSeenToday: 0, reviewedToday: 0, streak: 0, lastReviewDay: null });
const emptyPersisted = (): Persisted => ({ version: 2, userWords: [], progress: {}, hidden: [], settings: defaultSettings(), stats: defaultStats() });

const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const FRESH = { interval: 0, ease: 2.5, reps: 0, lapses: 0, reviews: 0, lastReviewed: null } as const;

function makeWord(input: NewWordInput, createdAt: number, id = makeId()): Word {
  return {
    id,
    term: input.term.trim(),
    meaning: (input.meaning ?? '').trim(),
    example: (input.example ?? '').trim(),
    pron: '',
    category: '',
    particle: '',
    senses: [],
    usage: '',
    deck: input.deck || MY_DECK,
    createdAt,
    due: createdAt,
    ...FRESH,
  };
}

const pack = (w: Word): Progress => [w.interval, w.ease, w.reps, w.lapses, w.due, w.lastReviewed ?? 0, w.reviews];
const unpack = ([interval, ease, reps, lapses, due, last, reviews]: Progress) => ({
  interval,
  ease,
  reps,
  lapses,
  due,
  lastReviewed: last || null,
  // Saves from before the counter existed: estimate from the review history.
  reviews: reviews ?? (last ? Math.max(1, reps + lapses) : 0),
});

/** Built-in words + the user's own words and progress -> the list the app works with. */
function hydrate(p: Persisted): AppData {
  const user = p.userWords;
  const userIds = new Set(user.map((w) => w.id));
  const userTerms = new Set(user.map((w) => normalizeTerm(w.term)));
  const hidden = new Set(p.hidden);
  // Edited built-in words keep the database's pronunciation and categories.
  const words = user.map((w) => {
    const s = SEED_BY_ID.get(w.id);
    if (!s || s.term !== w.term) return { ...w, senses: [], usage: '' };
    // The detailed meanings only apply while the user hasn't rewritten the text.
    const sameText = w.meaning === s.meaning && w.example === s.example;
    return { ...w, pron: s.pron, category: s.category, particle: s.particle, usage: s.usage, ...(s.extra ? { extra: s.extra } : {}), senses: sameText ? s.senses : [] };
  });
  SEED.forEach((e, i) => {
    const id = seedId(e.term);
    if (hidden.has(id) || userIds.has(id) || userTerms.has(normalizeTerm(e.term))) return;
    const pr = p.progress[id];
    // createdAt = position in the database, so new words come in the database's order.
    words.push({ ...e, id, createdAt: i, due: i, ...FRESH, ...(pr ? unpack(pr) : {}) });
  });
  return { words, settings: p.settings, stats: p.stats };
}

/** The reverse of hydrate: keep only what isn't already in the built-in database. */
export function dehydrate(d: AppData): Persisted {
  const userWords: Word[] = [];
  const progress: Record<string, Progress> = {};
  const present = new Set<string>();
  for (const w of d.words) {
    present.add(w.id);
    const s = isSeedId(w.id) ? SEED_BY_ID.get(w.id) : undefined;
    const unchanged = s && s.term === w.term && s.meaning === w.meaning && s.example === w.example && s.deck === w.deck;
    if (!unchanged) userWords.push(w);
    else if (w.lastReviewed !== null || w.reviews > 0) progress[w.id] = pack(w);
  }
  const hidden = [...SEED_BY_ID.keys()].filter((id) => !present.has(id));
  return { version: 2, userWords, progress, hidden, settings: d.settings, stats: d.stats };
}

/** Accepts saved data or a backup (current or the older v1 format) and fills any gaps. */
export function sanitize(raw: unknown): Persisted | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Persisted> & { words?: Word[] };
  const list = Array.isArray(r.userWords) ? r.userWords : Array.isArray(r.words) ? r.words : null;
  if (!list) return null;
  const now = Date.now();
  const userWords = list
    .filter((w) => w && typeof w.term === 'string' && w.term.trim())
    .map((w, i) => ({
      ...makeWord(w, now + i),
      ...w,
      id: w.id || makeId(),
      deck: w.deck || MY_DECK,
      reviews: w.reviews ?? (w.lastReviewed ? Math.max(1, (w.reps ?? 0) + (w.lapses ?? 0)) : 0),
    }));
  return {
    version: 2,
    userWords,
    progress: r.progress && typeof r.progress === 'object' ? r.progress : {},
    hidden: Array.isArray(r.hidden) ? r.hidden : [],
    settings: { ...defaultSettings(), ...(r.settings ?? {}) },
    stats: { ...defaultStats(), ...(r.stats ?? {}) },
  };
}

async function loadPersisted(): Promise<Persisted> {
  const json = await AsyncStorage.getItem(KEY);
  if (json) return sanitize(JSON.parse(json)) ?? emptyPersisted();
  const old = await AsyncStorage.getItem(OLD_KEY); // first version of the app
  return (old && sanitize(JSON.parse(old))) || emptyPersisted();
}

type Store = {
  data: AppData;
  loaded: boolean;
  addWords: (items: NewWordInput[]) => { added: number; skipped: number };
  updateWord: (id: string, patch: Partial<Pick<Word, 'term' | 'meaning' | 'example'>>) => void;
  deleteWord: (id: string) => void;
  resetWord: (id: string) => void;
  gradeWord: (id: string, grade: Grade) => void;
  countPractice: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  replaceAll: (data: Persisted) => void;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => hydrate(emptyPersisted()));
  const [loaded, setLoaded] = useState(false);
  // Mirror of the latest data so synchronous helpers (addWords) can read it.
  const ref = useRef(data);
  useLayoutEffect(() => {
    ref.current = data;
  }, [data]);

  useEffect(() => {
    loadPersisted()
      .then((p) => setData(hydrate(p)))
      .catch((e) => console.warn('Failed to load saved words', e))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    setSpeechPreferences(data.settings.voice, data.settings.slowSpeech);
  }, [data.settings.voice, data.settings.slowSpeech]);

  // Save shortly after changes (grading many cards quickly = one write).
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify(dehydrate(data)))
        .then(() => AsyncStorage.removeItem(OLD_KEY))
        .catch((e) => console.warn('Failed to save', e));
    }, 250);
    return () => clearTimeout(t);
  }, [data, loaded]);

  const addWords = useCallback((items: NewWordInput[]) => {
    const seen = new Set(ref.current.words.map((w) => normalizeTerm(w.term)));
    const now = Date.now();
    const fresh: Word[] = [];
    let skipped = 0;
    for (const item of items) {
      const key = normalizeTerm(item.term);
      if (!key || seen.has(key)) {
        skipped++;
        continue;
      }
      seen.add(key);
      fresh.push(makeWord(item, now + fresh.length));
    }
    if (fresh.length) setData((d) => ({ ...d, words: [...fresh, ...d.words] }));
    return { added: fresh.length, skipped };
  }, []);

  const mapWord = (id: string, fn: (w: Word) => Word) =>
    setData((d) => ({ ...d, words: d.words.map((w) => (w.id === id ? fn(w) : w)) }));

  const updateWord: Store['updateWord'] = useCallback((id, patch) => {
    mapWord(id, (w) => ({
      ...w,
      ...(patch.term !== undefined && patch.term.trim() && patch.term.trim() !== w.term ? { term: patch.term.trim(), pron: '' } : {}),
      ...(patch.meaning !== undefined ? { meaning: patch.meaning.trim() } : {}),
      ...(patch.example !== undefined ? { example: patch.example.trim() } : {}),
      // Rewritten text replaces the detailed meanings.
      ...((patch.meaning !== undefined && patch.meaning.trim() !== w.meaning) || (patch.example !== undefined && patch.example.trim() !== w.example)
        ? { senses: [] }
        : {}),
    }));
  }, []);

  const deleteWord = useCallback((id: string) => {
    setData((d) => ({ ...d, words: d.words.filter((w) => w.id !== id) }));
  }, []);

  const resetWord = useCallback((id: string) => {
    mapWord(id, (w) => ({ ...w, ...FRESH, due: w.createdAt }));
  }, []);

  const gradeWord = useCallback((id: string, grade: Grade) => {
    setData((d) => {
      const word = d.words.find((w) => w.id === id);
      if (!word) return d;
      const now = Date.now();
      const s = todayStats(d.stats, now);
      const today = dayKey(now);
      const streak = s.lastReviewDay === today ? s.streak : s.streak + 1;
      return {
        ...d,
        words: d.words.map((w) => (w.id === id ? applyGrade(w, grade, now) : w)),
        stats: {
          ...s,
          newSeenToday: s.newSeenToday + (isNew(word) ? 1 : 0),
          reviewedToday: s.reviewedToday + 1,
          streak,
          lastReviewDay: today,
        },
      };
    });
  }, []);

  /** Practice mode: count the review without changing the schedule. */
  const countPractice = useCallback((id: string) => {
    mapWord(id, (w) => ({ ...w, reviews: w.reviews + 1 }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  const replaceAll = useCallback((p: Persisted) => setData(hydrate(p)), []);

  const value = useMemo(
    () => ({ data, loaded, addWords, updateWord, deleteWord, resetWord, gradeWord, countPractice, updateSettings, replaceAll }),
    [data, loaded, addWords, updateWord, deleteWord, resetWord, gradeWord, countPractice, updateSettings, replaceAll],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

/** Number of words per deck, biggest first (with "My list" always first). */
export function deckCounts(words: Word[]): [string, number][] {
  const m = new Map<string, number>();
  for (const w of words) m.set(w.deck, (m.get(w.deck) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => (a[0] === MY_DECK ? -1 : b[0] === MY_DECK ? 1 : b[1] - a[1]));
}
