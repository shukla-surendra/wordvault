import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/** Current time, refreshed whenever the screen gains focus (or on demand). */
export function useNow(): [number, () => void] {
  const [now, setNow] = useState(() => Date.now());
  const refresh = useCallback(() => setNow(Date.now()), []);
  useFocusEffect(refresh);
  return [now, refresh];
}
