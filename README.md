# WordVault

An app for Android and iPhone to revise English words and phrases using spaced repetition. Built with Expo SDK 59 (React Native).

## What it does

- **Add words** one at a time, or **paste a whole list** from your notes. Put one word per line:
  ```
  resilient - able to recover quickly
  break the ice: to start a conversation | She told a joke to break the ice.
  ubiquitous = found everywhere
  serendipity
  ```
  The meaning can follow ` - `, `:`, `=` or a tab. An example sentence can follow ` | `. Lines with no meaning are fine; you can add it later. Words already in your list are skipped.
- **Review** with flashcards. Tap to see the answer, then rate it: Again / Hard / Good / Easy. Words you forget come back soon. Words you know wait longer each time (1 day, 3 days, 8 days, about 3 weeks, and so on).
- **New words per day** (5–100) so a big list doesn't swamp you.
- **Show meaning first** mode: you recall the English word from its meaning.
- **Signature phrases**: a separate deck of expressions for explaining, presenting and giving updates. On Review, pick a section and go through the list, test yourself (see a situation, say the phrase aloud), or read a script aloud.
- **Sentence patterns**: a separate deck with every tense, the conditionals, modals, passives, questions, linking and ready-made frames for everyday, technical and business situations, including what to say when you get stuck.
- **Pronunciation**: tap the speaker icon to hear the word.
- **Words list** with search, filters (Due / New / Learning / Mastered, and by deck), edit, delete and reset.
- **Backup / restore**: your progress and own words are stored on the phone. Export shares a backup text you can keep, and Restore loads it back.

## Built-in word database

The app ships with about 6,150 words, phrasal verbs, idioms and phrases taken from your `eng-skills` notes plus `word-sources/my-words.txt`, grouped into decks (My list, Vocabulary, Phrasal verbs, Idioms, Technical English, Business English, Architect lexicon, Communication, Project management, …).

- Words from **My list** and anything you add in the app are introduced first, then the **Signature phrases** and **Sentence patterns**. After that, new words come from a mix of all decks. On Home you can pick which decks new words come from.
- The phone stores only your progress, the words you add and your edits. The built-in words live inside the app.

Each word shows a pronunciation (`uh-BAN-duhn`; capitals mark the stress) and at least 2 example sentences you can tap to hear. Phrasal verbs can be filtered by topic and by particle (up, out, off…) on the Words screen.

- Signature phrases, by section, and the scripts to read aloud: `word-sources/signature-phrases.txt` (format at the top of the file).
- Sentence patterns, by section: `word-sources/sentence-patterns.txt`.
- Detailed entries (several meanings, examples for each, and how to use it): `word-sources/enriched/*.txt`. The format is described in `load_enriched` in `scripts/build_word_db.py`.
- Pronunciation comes from your notes, otherwise from the CMU Pronouncing Dictionary.
- Extra sentences: `word-sources/sentences.txt`
- Phrasal verb topics: `word-sources/phrasal-categories.txt`

To rebuild after your notes change (add words to `word-sources/my-words.txt` or edit the notes):

```bash
npm run build-words            # reads ~/projects/2026/platform-lab/eng-skills
python3 scripts/build_word_db.py /path/to/eng-skills   # or another folder
```

New words show up in the app automatically. Your progress, edits and deletions are kept.

## Run it

```bash
cd wordvault
npm install
npx expo start
```

Then scan the QR code with your phone:
- **Android**: in the Expo Go app
- **iPhone**: with the Camera app (opens Expo Go)

Your phone and computer must be on the same Wi-Fi.

> SDK 59 is a preview release right now. If the Expo Go app from the store says the project is incompatible, install the Expo Go build for SDK 59, or make a development build (`npx expo run:android` / `npx expo run:ios`, or `npx eas-cli@latest build --profile development`).

Press `w` in the terminal to open it in a web browser.

## Install it as a real app

Use EAS Build (free tier available; needs an Expo account):

```bash
npx eas-cli@latest build -p android --profile preview   # gives an installable .apk
npx eas-cli@latest build -p ios                          # needs an Apple Developer account
```

## Code layout

- `src/app/` – screens (Expo Router tabs): `index` (Home), `review`, `words`, `add`
- `src/lib/srs.ts` – spaced-repetition scheduling (simplified SM-2)
- `src/lib/parse.ts` – turns pasted notes into words
- `src/lib/store.tsx` – app data (built-in words + your progress), saved with AsyncStorage
- `src/lib/seed.ts`, `src/data/words.json` – the built-in word database
- `scripts/build_word_db.py` – builds `words.json` from your notes
- `src/components/ui.tsx` – shared buttons, cards and inputs

Checks: `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor`.
