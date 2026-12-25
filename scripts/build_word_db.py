#!/usr/bin/env python3
"""Builds the app's built-in word database (src/data/words.json).

Sources:
  1. word-sources/my-words.txt         ("term: meaning | example", one per line)
  2. word-sources/signature-phrases.txt (the "Signature phrases" deck)
  3. word-sources/sentence-patterns.txt (the "Sentence patterns" deck)
  4. an eng-skills notes folder (markdown):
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

from pronounce import pronounce
from sentences import polish, uses

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_NOTES = Path.home() / 'projects/2026/platform-lab/eng-skills'
MY_WORDS = ROOT / 'word-sources/my-words.txt'
SENTENCES = ROOT / 'word-sources/sentences.txt'
CATEGORIES = ROOT / 'word-sources/phrasal-categories.txt'
ENRICHED = ROOT / 'word-sources/enriched'
MEANINGS = ROOT / 'word-sources/meanings.txt'
TIPS = ROOT / 'word-sources/tips'
EXTRAS = ROOT / 'word-sources/extras'
DECK_MOVES = ROOT / 'word-sources/deck-moves.txt'
PHRASES_DECK = 'Phrases and expressions'
SIGNATURE = ROOT / 'word-sources/signature-phrases.txt'
SIGNATURE_DECK = 'Signature phrases'
PATTERNS = ROOT / 'word-sources/sentence-patterns.txt'
PATTERNS_DECK = 'Sentence patterns'
OUT = ROOT / 'src/data/words.json'

MAX_MEANING = 600
MAX_EXAMPLES = 3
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
    """Returns (meaning, example sentences, hindi)."""
    meaning, hindi, intro = '', '', ''
    examples: list[str] = []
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
            if m.group(1):
                examples.append(m.group(1))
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
            examples.append(line)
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
    # Any quoted full sentence in the entry counts, including numbered and arrowed lists.
    for raw in lines:
        line = clean(raw).strip()
        if re.match(r'^["“].{14,}[.?!]["”]?$', line) and not EXPLAINS.search(line):
            examples.append(line)
    return meaning, examples, hindi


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
        meaning, examples, hindi = meaning_from_body(term, body)
        pron = ''
        for line in body:
            m = re.match(r'^\s*\*?pronunciation\s*:\*?\s*(.+)$', line, re.I)
            if m:
                pron = clean(m.group(1)).strip('/ ')
                break
        has_note = any('no definition' in l for l in body)
        is_phrase = term[-1:] in '.?!…'  # e.g. "What do you suggest?" listed without text
        if not meaning and not examples and not has_note and not is_phrase:
            return  # a section heading, not a word
        if hindi and hindi not in meaning:
            meaning = f'{meaning} ({hindi})'
        entries.append(
            {
                'term': term,
                'meaning': shorten(meaning, MAX_MEANING),
                'examples': [shorten(strip_quotes(e), MAX_EXAMPLE) for e in examples],
                'pron': pron,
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
                                    'examples': [shorten(strip_quotes(example), MAX_EXAMPLE)],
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
            out.append({'term': line, 'meaning': '', 'examples': [], 'deck': 'My list', 'src': path.name})
            continue
        term, rest = m.group(1).strip(), m.group(2).strip()
        meaning, _, example = rest.partition(' | ')
        out.append({'term': term, 'meaning': meaning.strip(), 'examples': [e.strip() for e in example.split(' | ') if e.strip()], 'deck': 'My list', 'src': path.name})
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


def load_extra_sentences() -> dict[str, list[str]]:
    """word-sources/sentences.txt: "term | sentence | sentence" for words the notes don't cover."""
    out: dict[str, list[str]] = {}
    if SENTENCES.exists():
        for line in SENTENCES.read_text(encoding='utf-8').splitlines():
            if line.strip() and not line.startswith('#'):
                term, *sentences = [p.strip() for p in line.split(' | ')]
                out.setdefault(norm(term), []).extend(sentences)
    return out


PARTICLES = {'up', 'out', 'off', 'on', 'in', 'down', 'over', 'back', 'away', 'through', 'around', 'into', 'for', 'with', 'about', 'ahead'}


def particle_of(term: str) -> str:
    """The particle of a phrasal verb ("call off" -> "off"), '' if it doesn't look like one."""
    words = re.findall(r"[a-z']+", term.lower().replace('’', "'"))
    if not 2 <= len(words) <= 4 or words[0] in {'a', 'an', 'the', 'be', 'have', 'i', "i'm", 'it', 'on', 'in', 'all', 'out', 'off'}:
        return ''
    return words[1] if words[1] in PARTICLES else ''


EXTRA_KEYS = ('syn:', 'pairs:', 'vs:', 'origin:', 'region:', 'related:')


def parse_extra(extra: dict, key: str, value: str) -> None:
    """Extra sections of a detailed entry:

        syn: scurry, scamper (movement) | wreck, sabotage (plans)
        pairs: scuttle away, scuttle a deal
        vs: scurry: how it differs. | scuttlebutt: how it differs.
        origin: / region: one or two sentences
        related: sabotage, thwart
    """
    if not value:
        return
    if key == 'syn':
        groups = []
        for part in value.split(' | '):
            m = re.match(r'^(.*?)\s*\(([^()]+)\)$', part.strip())
            words, label = (m.group(1), m.group(2)) if m else (part.strip(), '')
            groups.append({'label': label.strip(), 'words': [x.strip() for x in words.split(',') if x.strip()]})
        extra['syn'] = groups
    elif key == 'vs':
        extra['vs'] = [{'word': w.strip(), 'note': n.strip()} for w, _, n in (p.partition(': ') for p in value.split(' | ')) if n.strip()]
    elif key in ('pairs', 'related'):
        extra[key] = [x.strip() for x in value.split(',') if x.strip()]
    else:
        extra[key] = value


def load_enriched() -> dict[str, dict]:
    """Hand-written rich entries, which replace the notes' meaning and sentences:

        ## Call out
        use: When and how people use it in daily speech.
        = Meaning label: the explanation
        - An example sentence.
        = Another meaning: …
        - …
    """
    out: dict[str, dict] = {}
    for path in sorted(ENRICHED.glob('*.txt')):
        entry = None
        for raw in path.read_text(encoding='utf-8').splitlines():
            line = raw.strip()
            if line.startswith('## '):
                entry = out[norm(line[3:])] = {'term': line[3:].strip(), 'usage': '', 'senses': []}
            elif line.count(' | ') >= 3 and line[0] not in '-=#' and not line.startswith(EXTRA_KEYS + ('use:', 'pron:', 'hi:')):
                # Compact one-line entry: term | meaning | sentence | sentence
                term, meaning, *examples = [p.strip() for p in line.split(' | ')]
                usage = ''
                if examples and examples[0].startswith('use:'):
                    usage, examples = examples[0][4:].strip(), examples[1:]
                out[norm(term)] = {'term': term, 'usage': usage, 'senses': [{'label': '', 'meaning': meaning, 'examples': examples}]}
                entry = None
            elif entry is None or not line:
                continue
            elif line.startswith('pron:'):  # for words the dictionary doesn't know
                entry['pron'] = line[5:].strip()
            elif line.startswith('use:'):
                entry['usage'] = line[4:].strip()
            elif line.startswith('hi:') and entry['senses']:  # Hindi gloss of the meaning above it
                entry['senses'][-1]['hi'] = line[3:].strip()
            elif line.startswith(EXTRA_KEYS):
                key, _, value = line.partition(':')
                parse_extra(entry.setdefault('extra', {}), key, value.strip())
            elif line.startswith('= '):
                label, sep, meaning = line[2:].partition(': ')
                if not sep:  # "= just the explanation", no label
                    label, meaning = '', label
                entry['senses'].append({'label': label.strip(), 'meaning': meaning.strip()[:1].upper() + meaning.strip()[1:], 'examples': []})
            elif line.startswith('- ') and entry['senses']:
                entry['senses'][-1]['examples'].append(line[2:].strip())
    return out


# Entries whose Hindi gloss in the notes means something else.
WRONG_HINDI = {'consecration', 'moot'}


def apply_meanings(words: list[dict]) -> None:
    """Clearer meanings from word-sources/meanings.txt; the notes' Hindi gloss is kept."""
    better = {}
    if MEANINGS.exists():
        for line in MEANINGS.read_text(encoding='utf-8').splitlines():
            if ' | ' in line and not line.startswith('#'):
                term, meaning = line.split(' | ', 1)
                better[norm(term)] = meaning.strip()
    for w in words:
        m = better.pop(norm(w['term']), None)
        if m:
            hindi = re.search(r'[\u0900-\u097F][\u0900-\u097F\u200c\u200d ]{1,30}', w['meaning'])
            w['meaning'] = f'{m} ({hindi.group(0).strip()})' if hindi and norm(w['term']) not in WRONG_HINDI else m
    if better:
        print('! meanings with no matching word:', ', '.join(list(better)[:10]))


def apply_enriched(words: list[dict]) -> None:
    rich = load_enriched()
    for w in words:
        w['senses'], w['usage'] = [], ''
        e = rich.pop(norm(w['term']), None)
        if e and e['senses']:
            w['pron'] = e.get('pron') or w['pron']
            w['senses'], w['usage'] = e['senses'], e['usage']
            if e.get('extra'):
                w['extra'] = e['extra']
            # Plain-text versions for the word list, search and editing.
            hindi = re.search(r'[\u0900-\u097F][\u0900-\u097F\u200c\u200d ]{1,30}', w['meaning'])
            if hindi and norm(w['term']) not in WRONG_HINDI:  # keep the notes' Hindi gloss
                e['senses'][0]['meaning'] += f' ({hindi.group(0).strip()})'
            w['meaning'] = ' • '.join(s['meaning'] for s in e['senses'])
            w['example'] = '\n'.join(x for s in e['senses'] for x in s['examples'])
    if rich:
        print('! enriched entries with no matching word:', ', '.join(e['term'] for e in rich.values()))


def apply_extras(words: list[dict]) -> None:
    """word-sources/extras/*.txt adds Hindi lines and extra sections to words that already have meanings:

        ## Track down
        hi: Hindi for meaning 1 | Hindi for meaning 2 | - (a dash skips one)
        syn: / pairs: / vs: / origin: / region: / related:   (same as detailed entries)
    """
    by_term = {norm(w['term']): w for w in words}
    for path in sorted(EXTRAS.glob('*.txt')):
        w = None
        for raw in path.read_text(encoding='utf-8').splitlines():
            line = raw.strip()
            if line.startswith('## '):
                w = by_term.get(norm(line[3:]))
                if w is None:
                    print('! extras with no matching word:', line[3:].strip())
            elif w is None or not line:
                continue
            elif line.startswith('hi:'):
                for sense, hi in zip(w['senses'], line[3:].split(' | ')):
                    if hi.strip() not in ('', '-'):
                        sense['hi'] = hi.strip()
            elif line.startswith(EXTRA_KEYS):
                key, _, value = line.partition(':')
                parse_extra(w.setdefault('extra', {}), key, value.strip())


def apply_tips(words: list[dict]) -> None:
    """word-sources/tips/*.txt: "term | how to use it", for words without a detailed entry."""
    tips = {}
    for path in sorted(TIPS.glob('*.txt')):
        for line in path.read_text(encoding='utf-8').splitlines():
            if ' | ' in line and not line.startswith('#'):
                term, tip = line.rsplit(' | ', 1)
                tips[norm(term)] = tip.strip()
    for w in words:
        tip = tips.pop(norm(w['term']), None)
        if tip and not w['usage']:
            if not w['senses']:
                examples = [e for e in w['example'].split('\n') if e]
                w['senses'] = [{'label': '', 'meaning': w['meaning'], 'examples': examples}]
            w['usage'] = tip
    if tips:
        print('! tips with no matching word:', ', '.join(list(tips)[:10]))


def add_categories(words: list[dict]) -> None:
    """Topic for each phrasal-verb entry, from word-sources/phrasal-categories.txt."""
    topics = {}
    if CATEGORIES.exists():
        for line in CATEGORIES.read_text(encoding='utf-8').splitlines():
            if '\t' in line:
                term, topic = line.split('\t', 1)
                topics[norm(term)] = topic.strip()
    for w in words:
        if w['deck'] == 'Phrasal verbs':
            w['category'] = topics.get(norm(w['term']), 'Uncategorised')
            if w['category'] != 'Idioms & expressions':
                w['particle'] = particle_of(w['term'])


def split_phrasal_deck(words: list[dict]) -> None:
    """Keeps real phrasal verbs in 'Phrasal verbs'; idioms, sentences and nouns go to their own deck.

    Rule: a verb + particle of at most three words stays. word-sources/deck-moves.txt lists exceptions.
    """
    keep, move = set(), set()
    for line in DECK_MOVES.read_text(encoding='utf-8').splitlines():
        if line.startswith('keep:'):
            keep.add(norm(line[5:]))
        elif line.startswith('move:'):
            move.add(norm(line[5:]))
    for w in words:
        if w['deck'] != 'Phrasal verbs':
            continue
        key = norm(w['term'])
        stays = key in keep or (key not in move and w['category'] != 'Idioms & expressions' and bool(w['particle']) and len(key.split()) <= 3)
        if not stays:
            w['deck'], w['category'], w['particle'] = PHRASES_DECK, '', ''


def load_phrase_deck(path: Path, deck: str) -> list[dict]:
    """signature-phrases.txt and sentence-patterns.txt: a deck each, with the section as the category (format in the files)."""
    out: list[dict] = []
    if not path.exists():
        return out
    section = ''

    def entry(term: str, senses: list[dict]) -> dict:
        return {'term': term, 'meaning': '', 'example': '', 'pron': '', 'category': section,  # whole sentences: listening beats a respelling
                'deck': deck, 'particle': '', 'senses': senses, 'usage': ''}

    for raw in path.read_text(encoding='utf-8').splitlines():
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        if line.startswith('== '):
            section = line[3:].strip()
        elif line.startswith('demo:'):
            term, usage = [p.strip() for p in line[5:].split(' | ')]
            out.append(entry(term, []) | {'usage': usage})
        elif line.startswith('= '):
            label, expression, script = [p.strip() for p in line[2:].split(' | ')]
            out[-1]['senses'].append({'label': label, 'meaning': expression, 'examples': [script]})
        else:
            term, when, *examples = [p.strip() for p in line.split(' | ')]
            usage = examples.pop()[4:].strip() if examples[-1].startswith('use:') else ''
            out.append(entry(term, [{'label': '', 'meaning': when, 'examples': examples}]) | {'usage': usage})
    for w in out:
        w['meaning'] = ' • '.join(s['meaning'] for s in w['senses'])
        w['example'] = '\n'.join(x for s in w['senses'] for x in s['examples'])
    return out


def describe_section(meaning: str) -> str:
    """Phrase banks use the section title as the "meaning"; say what the phrase is for."""
    m = re.match(r'^(?:[A-Z]\.\s*)?(.+?)\s+—\s+Connecting Phrases\b.*$', meaning)
    if m:
        return f'A linking phrase for {m.group(1).lower()}, to keep your speech flowing.'
    m = re.match(r'^(.+?)\s+—\s+Alternatives to ["“](.+?)["”]$', meaning)
    if m:
        return f'Say this instead of “{m.group(2)}” ({m.group(1).lower().removesuffix(" statements")} tone).'
    m = re.match(r'^(.+?)\s+—\s+Senior-Level Meeting Phrases$', meaning)
    if m:
        return f'A meeting phrase for {m.group(1).lower()}.'
    m = re.match(r'^General — Tutorial: (.+)$', meaning)
    if m:
        return f'A tip for {m.group(1)[0].lower()}{m.group(1)[1:]}.'
    if meaning == 'General — How I got from point A to point B':
        return 'A sentence for telling the story of how you progressed from where you started to where you are now.'
    if meaning == 'Explaining SPI':
        return 'A way to report schedule progress using SPI (Schedule Performance Index).'
    return meaning


# Headings in the notes that were picked up as entries, and duplicate spellings.
NOT_WORDS = {
    'miscellaneous notes (uncategorized)', 'praising an essay (examiner feedback phrases)', 'small english improvement',
    'describing a person positively (alternatives to "nice")', 'best strategy on governance', 'opinion/views',
    'what are you so bouncy about ?', 'conflated, conflate', 'conflate',
    'interesting sentences (vocabulary in context)', 'practice sentences (technical & architectural english)',
    'spoken english practice (use in meetings)',
}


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
        w['examples'] = [e for e in (good_example(w['term'], x) for x in w['examples']) if e]
    for w in collected:
        m = w['meaning'].lstrip(':;,–— ')
        w['meaning'] = m[:1].upper() + m[1:]
        w['meaning'] = describe_section(w['meaning'])
    collected = [w for w in collected if keep(w)]
    extra = load_extra_sentences()

    words: dict[str, dict] = {}
    for w in collected:
        key = norm(w['term'])
        kept = words.setdefault(key, {**w, 'examples': [], 'pron': ''})
        kept['meaning'] = kept['meaning'] or w['meaning']  # fill gaps from later sources
        kept['pron'] = kept['pron'] or w.get('pron', '')
        kept['examples'] += w['examples']

    for key, w in words.items():
        seen_ex: dict[str, str] = {}
        for e in w['examples'] + extra.get(key, []):
            e = polish(e)
            if e:
                seen_ex.setdefault(re.sub(r'\W', '', e.lower()), e)
        # Sentences that actually use the word come first.
        ranked = sorted(seen_ex.values(), key=lambda e: not uses(w['term'], e))
        w['example'] = '\n'.join(ranked[:MAX_EXAMPLES])
        w['pron'] = w['pron'] or pronounce(w['term'])
        w['category'] = ''

    final = [{k: w[k] for k in ('term', 'meaning', 'example', 'pron', 'category', 'deck')} | {'particle': ''} for w in words.values()]
    add_categories(final)
    split_phrasal_deck(final)
    final = [w for w in final if norm(w['term']) not in NOT_WORDS]
    apply_meanings(final)
    apply_enriched(final)
    apply_tips(final)
    apply_extras(final)
    # The app introduces new words in file order: my list, then the enriched entries, then a stable mix.
    mine = [w for w in final if w['deck'] == 'My list']
    rest = [w for w in final if w['deck'] != 'My list']
    random.Random(42).shuffle(rest)
    rest.sort(key=lambda w: not w['senses'])
    # Signature phrases, then sentence patterns, come straight after my list, and replace the same phrase in any other deck.
    phrase_decks = load_phrase_deck(SIGNATURE, SIGNATURE_DECK)
    known = {norm(w['term']) for w in phrase_decks}
    phrase_decks += [w for w in load_phrase_deck(PATTERNS, PATTERNS_DECK) if norm(w['term']) not in known]
    keys = {norm(w['term']) for w in phrase_decks}
    tips = {norm(w['term']): w['usage'] for w in mine + rest if norm(w['term']) in keys}
    for w in phrase_decks:
        w['usage'] = w['usage'] or tips.get(norm(w['term']), '')
    final = [w for w in mine if norm(w['term']) not in keys] + phrase_decks + [w for w in rest if norm(w['term']) not in keys]
    digest = hashlib.sha1(json.dumps(final, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({'version': digest, 'words': final}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')

    counts: dict[str, int] = {}
    for w in final:
        counts[w['deck']] = counts.get(w['deck'], 0) + 1
    print(f'{len(final)} unique words ({len(collected) + len(phrase_decks) - len(final)} duplicates merged) -> {OUT.relative_to(ROOT)}')
    for deck, n in sorted(counts.items(), key=lambda x: -x[1]):
        print(f'  {deck:<20} {n}')
    print(f'  enriched entries: {sum(1 for w in final if w["senses"])}')
    print(f'  without pronunciation: {sum(1 for w in final if not w["pron"])}')
    n = [len(w['example'].split('\n')) if w['example'] else 0 for w in final]
    print('  sentences per word 0/1/2/3:', [n.count(i) for i in range(4)])


if __name__ == '__main__':
    main()
