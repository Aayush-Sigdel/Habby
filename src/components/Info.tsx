import { Header, Label, Screen, s, secondary } from './ui';
import { View } from 'react-native';
export default function Info({ title, items }: { title: string; items: string[][] }) {
  return (
    <Screen top={<Header goBack title={title} />}>
      {items.map(([section, body]) => (
        <View key={section} style={s.stack}>
          <Label accessibilityRole="header" size={19} weight="black">
            {section}
          </Label>
          <Label weight="text" color={secondary} style={{ lineHeight: 24 }}>
            {body}
          </Label>
        </View>
      ))}
    </Screen>
  );
}
