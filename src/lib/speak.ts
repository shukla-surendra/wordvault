import * as Speech from 'expo-speech';

/** Joke and robotic voices that Apple ships; they are hard to understand. */
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley/i;
/** Voices known to sound natural, best first. */
const PREFERRED = ['samantha', 'google us english', 'aria', 'jenny', 'ava', 'allison', 'google uk english', 'daniel', 'karen'];


function score(v: Speech.Voice): number {
  const name = v.name.toLowerCase();
  const id = v.identifier.toLowerCase();
  let s = 0;
  if (v.quality === Speech.VoiceQuality.Enhanced || /enhanced|premium|natural|neural/.test(name + id)) s += 100;
  const i = PREFERRED.findIndex((p) => name.includes(p) || id.includes(p));
  if (i >= 0) s += 50 - i;
  const lang = v.language.replace('_', '-').toLowerCase();
  s += lang === 'en-us' ? 20 : lang === 'en-gb' ? 10 : 0;
  return s;
}

let cache: Speech.Voice[] = [];

/** Clear English voices on this device, best first. */
export async function listVoices(): Promise<Speech.Voice[]> {
  if (cache.length) return cache; // an empty result is retried: some phones load voices late
  const all = await Speech.getAvailableVoicesAsync();
  cache = all
    .filter((v) => v.language.toLowerCase().startsWith('en') && !NOVELTY.test(v.name) && !NOVELTY.test(v.identifier))
    .sort((a, b) => score(b) - score(a));
  return cache;
}

let chosenVoice: string | null = null;
let slow = false;

export function setSpeechPreferences(voice: string | null, slowSpeech: boolean) {
  chosenVoice = voice;
  slow = slowSpeech;
}

/** Makes written notes readable aloud: no brackets, Hindi glosses, dots or slashes. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[\u0900-\u097F\u200C\u200D]+/g, ' ')
    .replace(/…|\.{3}/g, ' ')
    .replace(/\bvs\.?(?=\s)/gi, 'versus')
    .replace(/\s*(\/|\|+)\s*/g, ' or ')
    .replace(/[“”"*_#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function speak(text: string) {
  const words = cleanForSpeech(text);
  if (!words) return;
  const voices = await listVoices().catch(() => []);
  const voice = voices.find((v) => v.identifier === chosenVoice) ?? voices[0];
  await Speech.stop();
  Speech.speak(words, { language: voice?.language ?? 'en-US', voice: voice?.identifier, rate: slow ? 0.65 : 0.9 });
}
