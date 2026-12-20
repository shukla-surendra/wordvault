import type { NewWordInput } from './types';

const BULLET = /^\s*(?:[-*•·]|\d+[.)])\s+/;
// First separator wins: tab, " | ", " - " (any dash with spaces), ":", "="
const SEPARATOR = /\t|\s+\|\s+|\s+[-–—]\s+|\s*[:=]\s*/;

/**
 * Turns pasted notes into words. One word/phrase per line:
 *   resilient - able to recover quickly
 *   break the ice: start a conversation | She told a joke to break the ice.
 *   ubiquitous = found everywhere
 *   serendipity            (meaning can be added later)
 * A third part after "|" (or a second tab) is used as the example sentence.
 */
export function parseBulk(text: string): NewWordInput[] {
  const out: NewWordInput[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(BULLET, '').trim();
    if (!line) continue;
    const m = SEPARATOR.exec(line);
    if (!m) {
      out.push({ term: line });
      continue;
    }
    const term = line.slice(0, m.index).trim();
    let rest = line.slice(m.index + m[0].length).trim();
    let example = '';
    const exSplit = /\t|\s+\|\s+/.exec(rest);
    if (exSplit) {
      example = rest.slice(exSplit.index + exSplit[0].length).trim();
      rest = rest.slice(0, exSplit.index).trim();
    }
    if (!term) continue;
    out.push({ term, meaning: rest, example });
  }
  return out;
}
