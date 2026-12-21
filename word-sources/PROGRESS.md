# Enrichment progress and how to continue

The full format (meanings with Hindi, synonyms, pairs, look-alikes, origin or region, related words) is described in
`.claude/skills/enrich-word/SKILL.md`, with a worked example in `.claude/skills/enrich-word/example-scuttle.txt`.

## Where things stand

| Deck | Done | Left |
| --- | --- | --- |
| My list | all 27 | 0 |
| Phrasal verbs (558) | 385 | 171, which have no senses yet |
| Idioms | 0 | 271 |
| Vocabulary | usage tips only | 1,873 |
| Communication | usage tips only | 671 |
| Project management, Technical English, Business English, Speaking, Stories | 0 | 297, 297, 115, 52, 39 |
| Architect lexicon | 0 | 1,613 |
| Phrases and expressions (new deck) | 0 | 341 |

Planned order after Phrasal verbs: Idioms, Vocabulary, Communication, the smaller decks, Architect lexicon, then Phrases and expressions.

## Where each kind of entry goes

- A word with no meanings yet: write a full entry in a new file `enriched/NN-<name>.txt` (last used: `33-phrasal-detailed-06.txt`; next is 34).
- A word that already has meanings: write only an add-on in `extras/<name>-NN.txt` (Hindi per meaning plus the extra cards).
- Moving a word between decks: `deck-moves.txt` (`keep:` / `move:` lines).
- A one-line usage note only: `tips/<name>.txt`, format `Term | tip`.

## Routine for each batch of about 30

1. List the next words that need work, for example the Phrasal verbs without senses:

```bash
python3 - <<'E'
import json
d=json.load(open('src/data/words.json'))['words']
p=[w for w in d if w['deck']=='Phrasal verbs' and not w['senses']]
for w in p[:32]: print(w['term'],'|',w['meaning'][:90],'|',w['example'][:110])
E
```

2. Write the entries (format below). Keep the term spelled exactly as in the deck, including odd forms such as `Chipping away | Chip away`.
3. Rebuild and check:

```bash
python3 scripts/build_word_db.py 2>&1 | grep -i "!\|enriched entries"
npx tsc --noEmit
```

   A line starting with `!` means a term did not match any word. Fix the spelling of the `##` line.
4. Skip or move entries that are not real items for that deck (duplicates, fragments, non-standard phrases); add `move:` lines to `deck-moves.txt`.

## Entry format

```
## Term
use: one or two sentences on how it is really used
= Label: short meaning
hi: Hindi meaning
- example sentence
- example sentence
syn: word, word (sense label) | word, word (sense label)
pairs: collocation, collocation, collocation
vs: term: note | term: note
origin: only when well established
region: British and American difference, only when real
related: word, word, word
```

## Rules that matter

- 1 to 4 meanings, 2 examples each. Hindi only when sure of it.
- Never put a comma inside a `pairs` item, because the list splits on commas.
- Examples must be generic, with no real people, employers or projects.
- Origin and region notes only when confident.
- Hindi lines need your review before release.
