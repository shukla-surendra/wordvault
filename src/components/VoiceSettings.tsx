import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Btn, Chip, Text } from '@/components/ui';
import { listVoices, speak } from '@/lib/speak';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const SAMPLE = 'She is very resilient. It took me a week to get up to speed.';

export function VoiceSettings() {
  const { s } = useTheme();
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
      <Text style={s.label}>Voice</Text>
      {voices.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          {voices.map((v, i) => (
            <Chip key={v.id} label={v.label} active={voice ? voice === v.id : i === 0} onPress={() => updateSettings({ voice: v.id })} />
          ))}
        </ScrollView>
      ) : (
        <Text style={[s.sub, { marginBottom: 14, fontSize: 12 }]}>Using your phone’s default English voice.</Text>
      )}
      <Text style={s.label}>Speaking speed</Text>
      <View style={[s.row, { marginBottom: 14 }]}>
        <Chip label="Normal" active={!slowSpeech} onPress={() => updateSettings({ slowSpeech: false })} />
        <Chip label="Slow" active={slowSpeech} onPress={() => updateSettings({ slowSpeech: true })} />
      </View>
      <Btn title="Test the voice" variant="soft" onPress={() => speak(SAMPLE)} />
      <Text style={[s.sub, { fontSize: 12, marginTop: 8 }]}>
        For a clearer voice, download an “Enhanced” English voice in your phone’s text-to-speech settings.
      </Text>
    </View>
  );
}
