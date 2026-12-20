import { isSeedId } from './seed';
import type { Grade, Stats, Word } from './types';

/** Local-calendar date key, e.g. 2026-12-20 */
export function dayKey(t: number = Date.now()): string {
  const d = new Date(t);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function startOfDay(t: number = Date.now()): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Midnight `n` calendar days after `t` (DST-safe). */
export function addDays(t: number, n: number): number {
  const d = new Date(startOfDay(t));
  d.setDate(d.getDate() + n);
  return d.getTime();
}

export const MASTERED_DAYS = 21;
export const isNew = (w: Word) => w.lastReviewed === null;
export const isMastered = (w: Word) => !isNew(w) && w.interval >= MASTERED_DAYS;
export const isDue = (w: Word, now = Date.now()) => !isNew(w) && w.due <= now;

export type WordStatus = 'new' | 'learning' | 'mastered';
export function statusOf(w: Word): WordStatus {
  if (isNew(w)) return 'new';
  return isMastered(w) ? 'mastered' : 'learning';
}

type SrsState = Pick<Word, 'interval' | 'ease' | 'reps' | 'lapses'>;

/** Simplified SM-2: returns the new interval (days) and state after a grade. */
export function nextState(w: SrsState, grade: Grade): SrsState {
  let { interval, ease, reps, lapses } = w;
  switch (grade) {
    case 0: // Again — start over, see it again this session
      return { interval: 0, ease: Math.max(1.3, ease - 0.2), reps: 0, lapses: lapses + 1 };
    case 1: // Hard
      interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
      ease = Math.max(1.3, ease - 0.15);
      break;
    case 2: // Good
      interval = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(interval * ease);
      break;
    case 3: // Easy
      interval = reps === 0 ? 4 : Math.round(Math.max(interval, 1) * ease * 1.3);
      ease = ease + 0.15;
      break;
  }
  return { interval: Math.max(1, interval), ease, reps: reps + 1, lapses };
}

export function applyGrade(w: Word, grade: Grade, now = Date.now()): Word {
  const s = nextState(w, grade);
  const due = s.interval === 0 ? now : addDays(now, s.interval);
  return { ...w, ...s, due, lastReviewed: now, reviews: w.reviews + 1 };
}

export function formatInterval(days: number): string {
  if (days <= 0) return 'now';
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1).replace(/\.0$/, '')}y`;
}

/** Human "next review" label for a word. */
export function dueLabel(w: Word, now = Date.now()): string {
  if (isNew(w)) return 'not studied';
  if (w.due <= now) return 'due now';
  const days = Math.round((startOfDay(w.due) - startOfDay(now)) / 86400000);
  if (days <= 1) return 'tomorrow';
  return `in ${formatInterval(days)}`;
}

/** Counters for today, rolled over if the stored day is stale. */
export function todayStats(stats: Stats, now = Date.now()): Stats {
  const today = dayKey(now);
  const yesterday = dayKey(addDays(now, -1));
  const fresh = stats.day === today ? stats : { ...stats, day: today, newSeenToday: 0, reviewedToday: 0 };
  const streakAlive = fresh.lastReviewDay === today || fresh.lastReviewDay === yesterday;
  return { ...fresh, streak: streakAlive ? fresh.streak : 0 };
}

export function newAllowance(newPerDay: number, stats: Stats): number {
  return Math.max(0, newPerDay - todayStats(stats).newSeenToday);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Not-yet-studied words in the order they should be introduced: words the user added
 * first (oldest first), then the built-in database in its own order. Only from `decks`
 * when given.
 */
export function newPool(words: Word[], decks: string[] | null): Word[] {
  const allowed = decks && decks.length ? new Set(decks) : null;
  return words
    .filter((w) => isNew(w) && (!allowed || allowed.has(w.deck)))
    .sort((a, b) => Number(isSeedId(a.id)) - Number(isSeedId(b.id)) || a.createdAt - b.createdAt);
}

/** Ids for a study session: everything due plus up to `maxNew` new words. */
export function buildQueue(words: Word[], maxNew: number, decks: string[] | null, now = Date.now()): string[] {
  const due = words.filter((w) => isDue(w, now));
  const fresh = newPool(words, decks).slice(0, Math.max(0, maxNew));
  return shuffle([...due, ...fresh]).map((w) => w.id);
}

export function randomSample(words: Word[], n: number): string[] {
  return shuffle(words).slice(0, n).map((w) => w.id);
}
