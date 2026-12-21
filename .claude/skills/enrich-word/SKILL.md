---
name: enrich-word
description: Write or upgrade a WordVault word entry in the approved detailed format (meanings with Hindi gloss, examples, usage tip, synonyms, common pairs, look-alikes, origin, UK/US note, related words). Use when asked to enrich, add context to, or expand a word, phrase, idiom or phrasal verb in word-sources/.
---

# Enrich a WordVault word

Every enriched entry follows the format in `example-scuttle.txt` (the approved reference). Read it before writing.

## Where entries live
- Write finished entries to `word-sources/enriched/NN-<name>.txt`, which `scripts/build_word_db.py` (`load_enriched`) reads. Match the term spelling already in `src/data/words.json`.
- Drafts for review go in `word-sources/drafts/<term>.txt`. Never put a draft in `enriched/` until the user approves it.
- Rebuild with `npm run build-words`, then check there is no "enriched entries with no matching word" warning.
- The build script (`parse_extra`) and the word screen (`Extras.tsx`, `Senses.tsx`) support all keys below. Detailed entries go in `enriched/27-detailed.txt` or a later file. A term must appear in only one enriched file.

- Decks: `word-sources/deck-moves.txt` decides which entries stay in "Phrasal verbs"; the rest are in "Phrases and expressions". Enrich phrasal verbs by their real verb + particle form.
- To add Hindi and extra sections to a word that already has meanings, write an add-on entry in `word-sources/extras/*.txt` (see `phrasal-01.txt`): `hi:` lines with `|` between meanings, then the extra keys. Only write full entries for words without meanings.

## Entry format
```
## Term
pron: STRESS-in-CAPS            (only if the dictionary lacks it)
use: when and how people use it, how formal, what to watch for. 1-3 sentences.
= Short label: plain-English meaning
hi: Hindi gloss for this meaning
- Example sentence using the term.
- Second example sentence.
(repeat = / hi: / - for each meaning)
syn: word, word (label) | word, word (label)   similar words, grouped by sense
pairs: common word partners, comma separated
vs: look-alike: how it differs. | look-alike: how it differs.   (term, colon, note)
origin: one or two sentences
region: British vs American difference, or "Used the same in both."
related: nearby words worth learning next
```

## Rules
1. One entry per term. Keep the term exactly as in `words.json`.
2. Meanings: only the meanings real people use. Skip archaic or rare senses unless they explain another sense (the ship sense of "scuttle" stays because it explains the origin). 1 to 4 meanings.
3. Each meaning has a short label (1-3 words), a plain-English definition in simple words, and exactly 2 example sentences. Every sentence must contain the term (or its inflected form) and be natural, workplace or daily life, no more than ~20 words.
4. Hindi gloss: short, natural Devanagari, one line per meaning. If unsure of a gloss, leave the `hi:` line out and flag it to the user. Never guess.
5. `use:` says register (formal, informal, rude), typical contexts, and the main trap. No filler such as "very useful word".
6. Optional sections (`syn`, `pairs`, `vs`, `origin`, `region`, `related`): include only when true and useful. Skip, don't pad. Skip `origin` unless it is well established and helps memory. No invented dates or etymologies.
7. Check facts you are not sure about (origin, UK/US difference) before writing; say so in the reply if unverified.
8. Language: simple English, sentence case, no terminal full stop on labels, British spelling unless the term is American. Rude or vulgar words get a clear "avoid at work" note in `use:`.
9. Privacy: examples must be generic. No real employer, client or project names.

## Process
1. Read the current entry in `words.json` (meaning, examples, pron, deck) and any existing enriched or tip text. Keep what is correct.
2. Write the draft to `word-sources/drafts/<term>.txt`.
3. Show it to the user and wait for approval when doing a first word or a new deck. For approved patterns in bulk, work in batches of about 25 and report each batch.
4. After approval, move to `enriched/`, rebuild, and confirm with a count of entries changed and no build warnings.
