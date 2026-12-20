"""Readable respelling ("uh-BAN-duhn") from the CMU Pronouncing Dictionary."""
import json
import re
import subprocess
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

VOWELS = {
    'AA': 'ah', 'AE': 'a', 'AH': 'uh', 'AO': 'aw', 'AW': 'ow', 'AY': 'ahy', 'EH': 'eh', 'ER': 'ur',
    'EY': 'ey', 'IH': 'i', 'IY': 'ee', 'OW': 'oh', 'OY': 'oy', 'UH': 'uu', 'UW': 'oo',
}
CONSONANTS = {'CH': 'ch', 'DH': 'th', 'HH': 'h', 'JH': 'j', 'NG': 'ng', 'SH': 'sh', 'TH': 'th', 'ZH': 'zh'}
# Consonant pairs/triples that can begin an English syllable.
ONSETS = {tuple(o.split()) for o in (
    'P R,P L,B R,B L,T R,D R,K R,K L,K W,G R,G L,G W,F R,F L,TH R,SH R,T W,D W,S P,S T,S K,S M,S N,S L,S W,'
    'P Y,B Y,K Y,F Y,M Y,HH Y,V Y,S P R,S P L,S T R,S K R,S K W'
).split(',')}


@lru_cache(maxsize=1)
def dictionary() -> dict:
    js = "import('cmu-pronouncing-dictionary').then(m=>process.stdout.write(JSON.stringify(m.dictionary)))"
    out = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def respell(arpabet: str) -> str:
    phones = arpabet.split()
    vowels = [i for i, p in enumerate(phones) if p[-1].isdigit()]
    if not vowels:
        return ''
    starts = [0]
    for a, b in zip(vowels, vowels[1:]):
        cluster = phones[a + 1 : b]
        take = 0  # how many consonants move to the next syllable
        for n in range(len(cluster), 0, -1):
            tail = tuple(cluster[-n:])
            if (n == 1 and tail[0] != 'NG') or tail in ONSETS:
                take = n
                break
        starts.append(b - take)
    out = []
    for s, e in zip(starts, starts[1:] + [len(phones)]):
        text, stressed = '', False
        for p in phones[s:e]:
            base = p.rstrip('012')
            if p[-1].isdigit():
                text += VOWELS[base]
                stressed = p[-1] == '1'
            else:
                text += CONSONANTS.get(base, base.lower())
        out.append(text.upper() if stressed else text)
    return '-'.join(out)


def pronounce(term: str) -> str:
    """Pronunciation of a word or short phrase; '' if any part is unknown."""
    text = re.sub(r'\([^)]*\)', ' ', term.replace('’', "'")).lower()
    words = [w.strip("'") for w in re.findall(r"[a-z']+|\d+", text)]
    if not words or len(words) > 7:
        return ''
    d = dictionary()
    parts = []
    for w in words:
        hit = d.get(w) or d.get(w + "'")
        if not hit:
            return ''
        parts.append(respell(hit))
    return ' '.join(parts)
