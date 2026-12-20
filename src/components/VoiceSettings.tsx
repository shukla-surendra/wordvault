import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Btn, C, Chip, styles } from '@/components/ui';
import { listVoices, speak } from '@/lib/speak';
import { useStore } from '@/lib/store';

const SAMPLE = 'She is very resilient. It took me a week to get up to speed.';

export function VoiceSettings() {
  const { data, updateSettings } = useStore();
  const { voice, slowSpeech } = data.settings;
  const [voices, setVoices] = useState<{ id: string; label: string }[]>([]);

  useEffect(() => {
    listVoices()
      .then((list) => setVoices(list.slice(0, 8).map((v) => ({ id: v.identifier, label: `${v.name} · ${v.language.slice(-2)}` }))))
      .catch(() => {});
  }, []);

  return (
    <View style={{ marginTop: 18 }}>
      <Text style={styles.label}>Voice</Text>
      {voices.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {voices.map((v, i) => (
            <Chip key={v.id} label={v.label} active={voice ? voice === v.id : i === 0} onPress={() => updateSettings({ voice: v.id })} />
          ))}
        </ScrollView>
      ) : (
        <Text style={[styles.sub, { marginBottom: 12, fontSize: 12 }]}>Using your phone’s default English voice.</Text>
      )}
      <Text style={styles.label}>Speaking speed</Text>
      <View style={[styles.row, { marginBottom: 12 }]}>
        <Chip label="Normal" active={!slowSpeech} onPress={() => updateSettings({ slowSpeech: false })} />
        <Chip label="Slow" active={slowSpeech} onPress={() => updateSettings({ slowSpeech: true })} />
      </View>
      <Btn title="Test the voice" variant="soft" onPress={() => speak(SAMPLE)} />
      <Text style={[styles.sub, { fontSize: 12, marginTop: 8, color: C.sub }]}>
        For a clearer voice, download an “Enhanced” English voice in your phone’s text-to-speech settings.
      </Text>
    </View>
  );
}
