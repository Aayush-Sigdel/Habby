import { useState } from 'react';
import { View } from 'react-native';
import { ChevronDown, ChevronRight } from '@/components/icons';
import { Card, Header, Hint, Label, Screen, Tap, s } from '@/components/ui';
type Entry = { packages: string[]; text: string };

export default function Credits() {
  const [selected, open] = useState(-1);
  const notices: Entry[] = require('../assets/notices.json').notices;
  return (
    <Screen top={<Header title="Open source" goBack />}>
      <Hint>
        Flow uses these libraries and fonts. Tap an entry to read its license and credits.
      </Hint>
      {notices.map(({ packages, text }, index) => {
        const expanded = index === selected;
        const Arrow = expanded ? ChevronDown : ChevronRight;
        const title =
          packages.length === 1
            ? packages[0]
            : packages[0] + ' and ' + (packages.length - 1) + ' more';
        return (
          <Card key={index} style={{ paddingVertical: 6 }}>
            <Tap
              accessibilityState={{ expanded }}
              accessibilityLabel={title}
              onPress={() => open(expanded ? -1 : index)}
              style={[s.row, { gap: 8 }]}
            >
              <Label style={s.flex}>{title}</Label>
              <Arrow size={18} color="#526B76" />
            </Tap>
            {expanded && (
              <View style={{ gap: 12, paddingBottom: 12 }}>
                {packages.length > 1 && (
                  <Label weight="heavy" size={14}>
                    {packages.join('\n')}
                  </Label>
                )}
                <Label selectable weight="text" size={14}>
                  {text}
                </Label>
              </View>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}
