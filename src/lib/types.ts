export type Sense = { label: string; meaning: string; examples: string[]; hi?: string };

/** Optional extra sections of a detailed entry. */
export type Extra = {
  syn?: { label: string; words: string[] }[]; // similar words, grouped by meaning
  pairs?: string[]; // common word partners
  vs?: { word: string; note: string }[]; // look-alikes and how they differ
  origin?: string;
  region?: string; // British vs American
  related?: string[];
};

export type Word = {
  id: string;
  term: string;
  meaning: string;
  example: string; // example sentences, one per line
  pron: string; // e.g. "uh-BAN-duhn"; '' if unknown
  category: string; // topic, phrasal verbs only
  particle: string; // "up", "off"…, phrasal verbs only
  senses: Sense[]; // detailed meanings, for enriched words only
  usage: string; // when and how to say it
  extra?: Extra; // synonyms, word pairs, origin… for detailed entries only
  deck: string; // e.g. "Vocabulary", "Idioms", "My list"
  createdAt: number; // also decides the order new words are introduced
  // Spaced-repetition state
  due: number; // timestamp (ms) when the word should next be reviewed
  interval: number; // days until next review after the last success
  ease: number; // growth factor for the interval
  reps: number; // successful reviews in a row
  lapses: number; // times forgotten
  reviews: number; // times you went through this card (reviews + practice)
  lastReviewed: number | null; // null = never studied ("new")
};

/** 0 = Again (forgot), 1 = Hard, 2 = Good, 3 = Easy */
export type Grade = 0 | 1 | 2 | 3;

export type Settings = {
  newPerDay: number;
  meaningFirst: boolean;
  decks: string[] | null; // decks new words come from; null = all
  voice: string | null; // text-to-speech voice id; null = best available
  slowSpeech: boolean;
  theme: 'system' | 'light' | 'dark';
  darkStyle: 'violet' | 'midnight' | 'forest' | 'ember' | 'black'; // colour variant used in dark mode
};

export type Stats = {
  day: string; // yyyy-mm-dd the "today" counters refer to
  newSeenToday: number;
  reviewedToday: number;
  streak: number;
  lastReviewDay: string | null;
};

/** In-memory app state: built-in words merged with the user's own words and progress. */
export type AppData = {
  words: Word[];
  settings: Settings;
  stats: Stats;
};

/** [interval, ease, reps, lapses, due, lastReviewed, reviews] (reviews missing in older saves) */
export type Progress = [number, number, number, number, number, number, number?];

/**
 * What is saved on the phone (and exported as a backup). Built-in words are not stored,
 * only progress on them, so storage stays small.
 */
export type Persisted = {
  version: 2;
  userWords: Word[]; // words the user added, plus built-in words the user edited
  progress: Record<string, Progress>; // studied, unedited built-in words
  hidden: string[]; // built-in word ids the user deleted
  settings: Settings;
  stats: Stats;
};

export type NewWordInput = { term: string; meaning?: string; example?: string; deck?: string };
