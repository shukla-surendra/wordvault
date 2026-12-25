import { useMemo, useState } from 'react';
import { Modal, View } from 'react-native';
import { PhraseList } from '@/components/PhraseList';
import { Btn, Card, Chip, Text } from '@/components/ui';
import { WordDetail } from '@/components/WordDetail';
import { DEMO_SECTION } from '@/lib/seed';
import { useTheme } from '@/lib/theme';
import type { Word } from '@/lib/types';

const SHOWN = 6; // sections visible before "More sections"

/** Practice card for a deck of phrases: pick a section, go through its list, test yourself or read a script. */
export function DeckPractice({ deck, about, words, onTest }: { deck: string; about: string; words: Word[]; onTest: (phrases: Word[]) => void }) {
  const { s } = useTheme();
  const inDeck = useMemo(() => words.filter((w) => w.deck === deck).sort((a, b) => a.createdAt - b.createdAt), [words, deck]);
  const scripts = inDeck.filter((w) => w.category === DEMO_SECTION);
  const phrases = inDeck.filter((w) => w.category !== DEMO_SECTION);
  const sections = [...new Set(phrases.map((w) => w.category).filter(Boolean))];
  const [section, setSection] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [showList, setShowList] = useState(false);
  const [scriptId, setScriptId] = useState<string | null>(null);
  if (!phrases.length) return null;

  const chosen = section ? phrases.filter((w) => w.category === section) : phrases;
  // The chosen section stays visible when the rest are folded away.
  const visible = expanded ? sections : sections.filter((name, i) => i < SHOWN || name === section);
  const folded = sections.length - visible.length;

  return (
    <Card>
      <Text style={s.h2}>{deck}</Text>
      <Text style={[s.sub, { marginBottom: 12 }]}>{about}</Text>
      <View style={[s.row, { flexWrap: 'wrap', rowGap: 8, marginBottom: 14 }]}>
        <Chip label={`All · ${phrases.length}`} active={!section} onPress={() => setSection(null)} />
        {visible.map((name) => (
          <Chip key={name} label={name} active={section === name} onPress={() => setSection(section === name ? null : name)} />
        ))}
        {folded > 0 && <Chip label={`+ ${folded} more sections`} active={false} onPress={() => setExpanded(true)} />}
        {expanded && sections.length > SHOWN && <Chip label="Show fewer" active={false} onPress={() => setExpanded(false)} />}
      </View>
      <Btn title={`Go through the list (${chosen.length})`} disabled={!chosen.length} onPress={() => setShowList(true)} />
      <Btn title="Test yourself" variant="soft" disabled={!chosen.length} onPress={() => onTest(chosen)} style={{ marginTop: 10 }} />
      {scripts.length > 0 && <Text style={[s.label, { marginTop: 18 }]}>Read a script aloud</Text>}
      {scripts.map((w) => (
        <Btn key={w.id} title={w.term} variant="outline" onPress={() => setScriptId(w.id)} style={{ marginTop: 8 }} />
      ))}

      <Modal visible={showList} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowList(false)}>
        <PhraseList title={section ?? deck} phrases={chosen} onClose={() => setShowList(false)} />
      </Modal>
      <Modal visible={scriptId !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setScriptId(null)}>
        {scriptId && <WordDetail id={scriptId} onClose={() => setScriptId(null)} />}
      </Modal>
    </Card>
  );
}
