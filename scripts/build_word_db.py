#!/usr/bin/env python3
"""Builds the app's built-in word database (src/data/words.json).

Sources:
  1. word-sources/my-words.txt         ("term: meaning | example", one per line)
  2. an eng-skills notes folder (markdown):
       - heading entries:  "# Word" followed by meaning + quoted examples
       - glossary tables:  | Term / Phrase | Meaning | Example |

Usage:  python3 scripts/build_word_db.py [path/to/eng-skills]
"""
from __future__ import annotations

import hashlib
import json
import random
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_NOTES = Path.home() / 'projects/2026/platform-lab/eng-skills'
MY_WORDS = ROOT / 'word-sources/my-words.txt'
OUT = ROOT / 'src/data/words.json'

MAX_MEANING = 260
MAX_EXAMPLE = 200
MAX_TERM = 60  # headings longer than this are section titles
MAX_PHRASE = 260  # table rows can hold whole sentences worth learning

# file -> (deck, heading level of entries)
HEADING_FILES = {
    'Vocabulary-Collections/vocab.md': ('Vocabulary', 1),
    'Vocabulary-Collections/phrasal-verbs.md': ('Phrasal verbs', 1),
    'Vocabulary-Collections/idioms.md': ('Idioms', 1),
    'Vocabulary-Collections/technical-english.md': ('Technical English', 1),
    'Vocabulary-Collections/business-communication.md': ('Business English', 2),
}


def deck_for(rel: str) -> str:
    if rel in HEADING_FILES:
        return HEADING_FILES[rel][0]
    name = Path(rel).name
    if name.startswith('architect-influence'):
        return 'Architect lexicon'
    if name == 'stories.md':
        return 'Stories'
    if rel.startswith('Project_Management/'):
        return 'Project management'
    if rel.startswith('Vocabulary-Collections/'):
        return 'Speaking'
    return 'Communication'


# ---------------------------------------------------------------- cleaning
LABEL_LINE = re.compile(
    r'^(?:usage\s+)?(?:meaning|definition|examples?|usage|example sentences?|in a sentence|how to use it)\s*:?$', re.I
)
GRAMMAR_LINE = re.compile(r'^(?:plural noun|noun|verb|adjective|adverb)\s*:\s*(.*)$', re.I)
BULLET = re.compile(r'^\s*(?:[-*•]|👉|\d+\\?\.)\s+')
QUOTE_START = re.compile(r'^\s*(?:[-*]\s+)?(?:🗣\s*)?\**\*?\s*["“‘]')
DEVANAGARI = re.compile(r'[\u0900-\u097F]')
POS_ONLY = re.compile(
    r'^(?:\d+\\?\.|noun|verb|adjective|adverb|phrasal verb|idiom|phrase|pronoun|preposition|conjunction|interjection|plural noun)'
    r'(?:\s*[,/;]\s*\w+)*\.?$',
    re.I,
)


def clean(s: str) -> str:
    s = re.sub(r'<[^>]+>', ' ', s)
    s = re.sub(r'!?\[([^\]]*)\]\([^)]*\)', r'\1', s)  # links/images -> text
    s = s.replace('\\', '')
    s = re.sub(r'(\*\*|__|`)', '', s)
    s = re.sub(r'(?<![\w*])\*(?!\s)|(?<!\s)\*(?![\w*])', '', s)  # italics markers
    s = re.sub('[🗣👉✅❌➡️→]', '', s)
    s = re.sub(r'^\s*(?:>|[-*+]|\d+\.)\s+', '', s)
    return re.sub(r'\s+', ' ', s).strip()


def strip_quotes(s: str) -> str:
    s = s.strip()
    s = re.sub(r'^(?:e\.g\.,?|example:?|ex:)\s*', '', s, flags=re.I)
    while len(s) > 1 and s[0] in '"“‘\'' and s[-1] in '"”’\'':
        s = s[1:-1].strip()
    s = s.strip('"“”')
    return s


def shorten(s: str, limit: int) -> str:
    if len(s) <= limit:
        return s
    cut = s[:limit]
    m = max(cut.rfind('. '), cut.rfind('; '))
    if m > limit * 0.5:
        return cut[: m + 1].strip()
    return cut[: cut.rfind(' ')].rstrip(',;:') + '…'


def tidy_term(t: str) -> str:
    t = clean(t).strip('"“”*_ ')
    return t


SECTION_NAMES = {'index', 'contents', 'glossary', 'summary', 'notes', 'common spoken sentences', 'connecting phrases you can use', 'modal verbs'}


def bad_term(t: str, heading: bool = False) -> bool:
    long_ok = not heading or t[-1:] in '.?!…'  # whole sentences are phrases, not section titles
    if not t or len(t) > (MAX_PHRASE if long_ok else MAX_TERM):
        return True
    if re.match(r'^\d+[.)]', t):
        return True
    low = t.lower()
    if low.startswith('glossary') or low == 'contents':
        return True
    return heading and (low in SECTION_NAMES or low.startswith(('index', 'depends on /')))


# "\"Mugging up\" is an informal British term that means to study…" -> "to study…"
EXPLAINS = re.compile(r'\b(?:means|meaning:|is (?:an?|the) (?:informal|idiom|phrase|expression|adjective|verb|noun|common|british|american)\b)', re.I)


def strip_lead_in(term: str, meaning: str) -> str:
    head = meaning[:160]
    starts_with_term = head[:1] in '"“\'' or head.lower().startswith(('the phrase', 'the idiom', 'the expression', term.lower()[:6]))
    if starts_with_term:
        m = re.search(r'\b(?:means|meaning:|refers to|is used to mean)\s*:?\s*(?:that\s+)?', head, re.I)
        if m and len(meaning) - m.end() > 8:
            return meaning[m.end():].lstrip(' :')
    return meaning


# ---------------------------------------------------------- heading entries
def meaning_from_body(term: str, lines: list[str]) -> tuple[str, str, str]:
    """Returns (meaning, example, hindi)."""
    meaning, example, hindi, intro = '', '', '', ''
    bullets: list[str] = []
    want_meaning_next = False
    for raw in lines:
        if raw.lstrip().startswith(('|', '#', '```')) or 'Back to index' in raw:
            continue
        line = clean(raw)
        if not line or line.lower().startswith(('pronunciation', 'related:', 'see also', 'synonym', 'antonym')):
            continue
        if bullets and not meaning and not BULLET.match(raw):
            meaning = '; '.join(bullets)  # the list of senses has ended
        if 'no definition captured' in line.lower() or 'no definitions captured' in line.lower():
            continue  # a note, not the meaning
        # Hindi gloss on its own line, e.g. "( परिचित)"
        if DEVANAGARI.search(line) and len(line) < 60 and not hindi:
            hindi = line.strip('() ')
            continue
        if LABEL_LINE.match(line) or '||' in line or re.match(r'^Pr\s*[.:]', line):
            if re.match(r'^(?:meaning|definition)', line, re.I) and not meaning:
                want_meaning_next = True
            continue
        g = GRAMMAR_LINE.match(line)
        if g:
            rest = g.group(1)
            if ';' in rest or not rest or rest.lower().startswith(term.lower()[:4]):
                continue  # word forms, not a meaning
            line = rest
        line = re.sub(r'^(?:[NVA]|Adj|Adv)\.\s*:?\s*', '', line)
        line = re.sub(r'^(?:noun|verb|adjective|adverb)(?: phrase)?\s*(?:[—–-]\s*|(?=the\s))', '', line, flags=re.I)
        is_quote = bool(QUOTE_START.match(raw))
        m = re.match(r'^(?:meaning|definition)\s*[:\-–]\s*(.*)$', line, re.I)
        if m and not meaning:
            if m.group(1):
                meaning = m.group(1)
            else:
                want_meaning_next = True
            continue
        m = re.match(r'^(?:example|e\.g\.|usage)s?\s*[:\-–]\s*(.*)$', line, re.I)
        if m:
            if not example and m.group(1):
                example = m.group(1)
            continue
        if want_meaning_next and not meaning:
            meaning = line
            want_meaning_next = False
            continue
        if is_quote and not meaning and not want_meaning_next and EXPLAINS.search(line[:160]):
            # An explanation that starts with the quoted term. If it stops at "means:",
            # the meaning is on the following lines.
            rest = strip_lead_in(term, line).rstrip(': ')
            if rest != line.rstrip(': ') and len(rest) > 8:
                meaning = rest
            else:
                intro = intro or line.rstrip(': ')
            continue
        if is_quote:
            if not example:
                example = line
            continue
        if line.endswith(':'):
            intro = intro or line.rstrip(': ')
            continue
        if intro and not meaning and BULLET.match(raw) and len(bullets) < 3:
            bullets.append(line.rstrip(',;. '))  # "X means:" followed by a list of senses
            continue
        if not meaning and not bullets and not POS_ONLY.match(line) and len(line) > 3:
            meaning = line
    if not meaning and bullets:
        meaning = '; '.join(bullets)
    if not meaning and intro:
        meaning = intro  # e.g. "If you're not very sure, you might use these phrases" 
    meaning = strip_lead_in(term, meaning).rstrip(' :')
    # "“Agreed upon” means something that ..." -> "Something that ..."
    meaning = re.sub(
        r'^(?:the (?:phrase|idiom|expression|word|term)\s+)?["“]?' + re.escape(term)
        + r'["”]?\s*(?:\([^)]*\)\s*)?(?:means|refers to|is used to mean|is an? [\w\s-]{0,30}?(?:that|which) means)\s+(?:that\s+)?',
        '', meaning, flags=re.I,
    )
    if meaning and meaning[0].islower():
        meaning = meaning[0].upper() + meaning[1:]
    return meaning, example, hindi


def parse_heading_file(text: str, level: int, deck: str, rel: str) -> list[dict]:
    head = re.compile(r'^(#{1,%d}) (.+?)\s*#*\s*$' % level)
    entries, cur, body = [], None, []
    first_h1_skipped = level > 1

    def flush():
        if cur is None:
            return
        term = tidy_term(cur)
        if bad_term(term, heading=True):
            return
        meaning, example, hindi = meaning_from_body(term, body)
        has_note = any('no definition' in l for l in body)
        is_phrase = term[-1:] in '.?!…'  # e.g. "What do you suggest?" listed without text
        if not meaning and not example and not has_note and not is_phrase:
            return  # a section heading, not a word
        if hindi and hindi not in meaning:
            meaning = f'{meaning} ({hindi})'
        entries.append(
            {
                'term': term,
                'meaning': shorten(meaning, MAX_MEANING),
                'example': shorten(strip_quotes(example), MAX_EXAMPLE),
                'deck': deck,
                'src': rel,
            }
        )

    for line in text.splitlines():
        m = head.match(line)
        if m:
            flush()
            if not first_h1_skipped and len(m.group(1)) == 1:
                first_h1_skipped = True
                cur, body = None, []
                continue
            cur = m.group(2) if len(m.group(1)) == level else None
            body = []
        elif cur is not None:
            body.append(line)
    flush()
    return entries


# ------------------------------------------------------------ glossary tables
TERM_COL = re.compile(r'^(term|phrase|word|idiom|expression|term ?/ ?phrase|phrase ?/ ?idiom)s?$', re.I)
MEANING_COL = re.compile(r'meaning|definition', re.I)
EXAMPLE_COL = re.compile(r'example|say it like|usage', re.I)
# When a table has no Meaning column, one of these describes the phrase instead.
CONTEXT_COL = re.compile(r'situation|when to use|what it (?:tracks|does)|context|purpose|use (?:it )?when', re.I)


def split_row(line: str) -> list[str]:
    line = line.strip()
    if line.startswith('|'):
        line = line[1:]
    if line.endswith('|'):
        line = line[:-1]
    return [c.strip() for c in re.split(r'(?<!\\)\|', line)]


def parse_tables(text: str, deck: str, rel: str) -> list[dict]:
    lines = text.splitlines()
    out = []
    i = 0
    while i < len(lines) - 1:
        if lines[i].lstrip().startswith('|') and re.match(r'^\s*\|?\s*:?-{3,}', lines[i + 1]):
            header = [clean(c) for c in split_row(lines[i])]
            t = next((k for k, h in enumerate(header) if TERM_COL.match(h)), None)
            mcol = next((k for k, h in enumerate(header) if MEANING_COL.search(h) and k != t), None)
            if mcol is None:
                mcol = next((k for k, h in enumerate(header) if CONTEXT_COL.search(h) and k != t), None)
            ecol = next((k for k, h in enumerate(header) if EXAMPLE_COL.search(h) and k not in (t, mcol)), None)
            i += 2
            while i < len(lines) and lines[i].lstrip().startswith('|'):
                cells = split_row(lines[i])
                if t is not None and len(cells) > t and (mcol is not None or ecol is not None):
                    term = tidy_term(cells[t])
                    meaning = clean(cells[mcol]) if mcol is not None and mcol < len(cells) else ''
                    meaning = re.sub(r'^[A-Z]\.\s+', '', meaning).strip('*_ ')  # "A. Adding Information — …"
                    if meaning in {'-', '—'} or 'no definition captured' in meaning.lower():
                        meaning = ''
                    example = clean(cells[ecol]) if ecol is not None and ecol < len(cells) else ''
                    if not bad_term(term) and (meaning or example):
                        if True:
                            out.append(
                                {
                                    'term': term,
                                    'meaning': shorten(meaning[:1].upper() + meaning[1:], MAX_MEANING),
                                    'example': shorten(strip_quotes(example), MAX_EXAMPLE),
                                    'deck': deck,
                                    'src': rel,
                                }
                            )
                i += 1
        else:
            i += 1
    return out


# ------------------------------------------------------------------- my words
def parse_my_words(path: Path) -> list[dict]:
    out = []
    if not path.exists():
        return out
    for raw in path.read_text(encoding='utf-8').splitlines():
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        m = re.match(r'^(.+?)\s*(?::|=|\t|\s[-–—]\s)\s*(.+)$', line)
        if not m:
            out.append({'term': line, 'meaning': '', 'example': '', 'deck': 'My list', 'src': path.name})
            continue
        term, rest = m.group(1).strip(), m.group(2).strip()
        meaning, _, example = rest.partition(' | ')
        out.append({'term': term, 'meaning': meaning.strip(), 'example': example.strip(), 'deck': 'My list', 'src': path.name})
    return out


# ----------------------------------------------------------------------- main
def good_example(term: str, ex: str) -> str:
    e = ex.strip()
    low, t = e.lower(), term.lower().strip('…?. ')
    if not e or low.strip('…?. ') == t:
        return ''
    if re.search(r'["”]\s*(?:means|is an?|refers)\b|\bmeans\b.*\bto\b.*:$', e) or e.endswith(':'):
        return ''
    return e


def keep(w: dict) -> bool:
    # Words without a meaning are kept (the app lets you add it); junk meanings are not.
    m = w['meaning']
    return not m or (len(m) >= 4 and not m.endswith(':'))


def norm(t: str) -> str:
    return re.sub(r'\s+', ' ', t.strip().lower())


def main() -> None:
    notes = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else DEFAULT_NOTES
    collected: list[dict] = parse_my_words(MY_WORDS)

    if notes.is_dir():
        files = sorted(p for p in notes.rglob('*.md') if p.relative_to(notes).parts[0] not in ('mkdocs-site', 'docs', 'site') and p.name != 'CLAUDE.md')
        # Dedicated word lists first so their entries win duplicates.
        files.sort(key=lambda p: (p.relative_to(notes).as_posix() not in HEADING_FILES, p.as_posix()))
        for p in files:
            rel = p.relative_to(notes).as_posix()
            text = p.read_text(encoding='utf-8', errors='replace')
            if rel in HEADING_FILES:
                deck, level = HEADING_FILES[rel]
                collected += parse_heading_file(text, level, deck, rel)
            collected += parse_tables(text, deck_for(rel), rel)
    else:
        print(f'! notes folder not found: {notes} (using my-words.txt only)')

    for w in collected:
        w['example'] = good_example(w['term'], w['example'])
    collected = [w for w in collected if keep(w)]

    words: dict[str, dict] = {}
    for w in collected:
        key = norm(w['term'])
        if key in words:
            kept = words[key]
            if not kept['meaning'] and w['meaning']:  # fill gaps from later sources
                kept['meaning'] = w['meaning']
            if not kept['example'] and w['example']:
                kept['example'] = w['example']
            continue
        words[key] = w

    final = [{k: w[k] for k in ('term', 'meaning', 'example', 'deck')} for w in words.values()]
    # The app introduces new words in file order: my list first, then a stable mix of every deck.
    mine = [w for w in final if w['deck'] == 'My list']
    rest = [w for w in final if w['deck'] != 'My list']
    random.Random(42).shuffle(rest)
    final = mine + rest
    digest = hashlib.sha1(json.dumps(final, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({'version': digest, 'words': final}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')

    counts: dict[str, int] = {}
    for w in final:
        counts[w['deck']] = counts.get(w['deck'], 0) + 1
    print(f'{len(final)} unique words ({len(collected) - len(final)} duplicates merged) -> {OUT.relative_to(ROOT)}')
    for deck, n in sorted(counts.items(), key=lambda x: -x[1]):
        print(f'  {deck:<20} {n}')
    print(f'  without example: {sum(1 for w in final if not w["example"])}')


if __name__ == '__main__':
    main()
