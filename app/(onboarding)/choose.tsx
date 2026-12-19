import { router } from 'expo-router';
import { Plus } from '@/components/icons';
import { Button, Card, Screen, Header, Hint, LinkRow } from '@/components/ui';
import { templates, glyph } from '@/components/habitIcons';
export default function Choose() {
  return (
    <Screen
      top={<Header goBack title="Pick one habit" />}
      footer={<Button icon={Plus} label="Create my own" onPress={() => router.push('/habit')} />}
    >
      <Hint>Start with something small. You can change the goal and days before you save.</Hint>
      <Card style={{ gap: 0, paddingVertical: 6 }}>
        {templates.map((t, i) => (
          <LinkRow
            key={t.title}
            label={t.title}
            icon={glyph[t.icon]}
            tone={t.tone}
            detail={t.kind === 'check' ? 'Daily check-in' : t.target + ' ' + t.unit + ' a day'}
            onPress={() => router.push({ pathname: '/habit', params: { template: String(i) } })}
          />
        ))}
      </Card>
    </Screen>
  );
}
