import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { C } from '@/components/ui';
import { speak } from '@/lib/speak';

/** Example sentences, one per line in `text`. Tap one to hear it. */
export function Sentences({ text }: { text: string }) {
  const list = text.split('\n').map((s) => s.trim()).filter(Boolean);
  return (
    <View style={{ width: '100%', gap: 8 }}>
      {list.map((s, i) => (
        <Pressable
          key={i}
          onPress={() => speak(s)}
          accessibilityLabel={`Listen: ${s}`}
          style={({ pressed }) => ({ flexDirection: 'row', gap: 10, padding: 10, borderRadius: 10, backgroundColor: C.bg, opacity: pressed ? 0.7 : 1 })}
        >
          <Ionicons name="volume-medium-outline" size={18} color={C.primary} style={{ marginTop: 1 }} />
          <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: C.text }}>{s}</Text>
        </Pressable>
      ))}
    </View>
  );
}
