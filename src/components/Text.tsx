import { createContext, useContext } from 'react';
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { F, FONT_FILES } from '@/lib/theme';

type Weight = keyof typeof FONT_FILES.body;

function weightOf(w: TextStyle['fontWeight']): Weight {
  const n = w === 'bold' ? 700 : w === 'normal' || w == null ? 400 : Number(w);
  if (n >= 800) return '800';
  if (n >= 700) return '700';
  if (n >= 600) return '600';
  if (n >= 500) return '500';
  return '400';
}

const Nested = createContext(false);

/**
 * Text in the app's fonts. Custom fonts have one file per weight (Android ignores
 * fontWeight for them), so this maps fontWeight to the right file.
 * fontFamily: F.display → the serif face. Nested Text with no font settings inherits its parent.
 */
export function Text({ style, children, ...props }: TextProps) {
  const nested = useContext(Nested);
  const flat = StyleSheet.flatten(style) ?? {};
  const { fontFamily, fontWeight, fontStyle } = flat;
  let fixed = style;
  if (fontFamily !== F.mono && !(nested && fontFamily === undefined && fontWeight === undefined)) {
    const w = weightOf(fontWeight);
    const family =
      fontFamily === F.display
        ? fontStyle === 'italic'
          ? FONT_FILES.displayItalic
          : FONT_FILES.display[w]
        : fontFamily === undefined || fontFamily === F.body
          ? FONT_FILES.body[w]
          : fontFamily;
    fixed = [style, { fontFamily: family, fontWeight: undefined }];
  }
  return (
    <RNText style={fixed} {...props}>
      {nested ? children : <Nested.Provider value>{children}</Nested.Provider>}
    </RNText>
  );
}
