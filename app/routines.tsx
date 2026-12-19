import { View } from 'react-native';
import { router } from 'expo-router';
import { Pencil, Timer, Check } from '@/components/icons';
import { useFlow } from '@/store';
import {
  back,
  Add,
  Card,
  Header,
  Hint,
  Label,
  Row,
  s,
  Screen,
  Tap,
  useTheme,
} from '@/components/ui';
export default function Routines() {
  const { data, configure } = useFlow();
  const { action } = useTheme();
  return (
    <Screen
      top={
        <Header
          goBack
          title="Routines"
          actions={<Add label="New routine" onPress={() => router.push('/routine')} />}
        />
      }
    >
      <Hint>Choose a timer or use the pencil to edit a routine.</Hint>
      {data.routines.map((r) => (
        <Card key={r.id}>
          <Row>
            <Tap
              accessibilityState={{ selected: r.id === data.prefs.selectedRoutine }}
              style={[s.row, s.flex, { gap: 12, justifyContent: 'flex-start' }]}
              onPress={() => {
                configure({ selectedRoutine: r.id });
                back();
              }}
            >
              {r.id === data.prefs.selectedRoutine ? (
                <Check size={22} color={action} />
              ) : (
                <Timer size={22} color={action} />
              )}
              <View style={s.flex}>
                <Label weight="heavy">{r.name}</Label>
                <Hint>
                  {r.focus} min focus · {r.break} min break
                </Hint>
              </View>
            </Tap>
            <Tap
              accessibilityLabel={'Edit ' + r.name}
              style={[s.center, { width: 48 }]}
              onPress={() => router.push({ pathname: '/routine', params: { id: r.id } })}
            >
              <Pencil color={action} size={19} />
            </Tap>
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
