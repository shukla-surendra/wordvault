import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/Text';
import { speak } from '@/lib/speak';
import { useTheme } from '@/lib/theme';

/** Example sentences, one per line in `text`. Tap one to hear it. */
export function Sentences({ text }: { text: string }) {
  const { c } = useTheme();
  const list = text.split('\n').map((s) => s.trim()).filter(Boolean);
  return (
    <View style={{ width: '100%', gap: 8 }}>
      {list.map((s, i) => (
        <Pressable
          key={i}
          onPress={() => speak(s)}
          accessibilityLabel={`Listen: ${s}`}
          style={({ pressed }) => ({
            flexDirection: 'row',
            gap: 10,
            paddingVertical: 11,
            paddingHorizontal: 12,
            borderRadius: 14,
            borderLeftWidth: 3,
            borderLeftColor: c.tint,
            backgroundColor: c.raised,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text style={{ flex: 1, fontSize: 15, lineHeight: 22, color: c.text }}>{s}</Text>
          <Ionicons name="volume-medium-outline" size={18} color={c.tint} style={{ marginTop: 2 }} />
        </Pressable>
      ))}
    </View>
  );
}
