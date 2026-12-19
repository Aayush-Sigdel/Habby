import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Trash2 } from '@/components/icons';
import { useFlow } from '@/store';
import { uid } from '@/domain/model';
import { changeRule, ruleOn } from '@/domain/habits';
import { back, Button, Confirm, Field, Header, Hint, Screen } from '@/components/ui';
export default function RoutineEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, today, change } = useFlow();
  const current = data.routines.find((t) => t.id === id);
  const [name, setName] = useState(current?.name ?? '');
  const [focus, setFocus] = useState(String(current?.focus ?? 25));
  const [rest, setRest] = useState(String(current?.break ?? 5));
  const linked = !!id && data.habits.some((h) => h.routineId === id);
  const valid = !!name.trim() && +focus > 0 && +focus <= 1440 && !!rest && +rest <= 1440;
  const save = () => {
    const value = { id: current?.id ?? uid(), name: name.trim(), focus: +focus, break: +rest };
    if (
      change((d) => ({
        ...d,
        routines: current
          ? d.routines.map((t) => (t.id === id ? value : t))
          : [...d.routines, value],
        prefs: { ...d.prefs, selectedRoutine: value.id },
        habits: linked
          ? d.habits.map((h) =>
              h.routineId === id
                ? {
                    ...h,
                    rules: changeRule(h, { ...ruleOn(h, today), from: today, target: value.focus }),
                  }
                : h,
            )
          : d.habits,
      }))
    )
      back();
  };
  return (
    <Screen
      top={<Header title={current ? 'Edit routine' : 'New routine'} goBack />}
      footer={<Button label="Save & select" onPress={save} disabled={!valid} />}
    >
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Deep work"
        maxLength={256}
      />
      <Field
        label="Focus minutes"
        value={focus}
        onChangeText={(t) => setFocus(t.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={4}
      />
      <Field
        label="Break minutes"
        value={rest}
        onChangeText={(t) => setRest(t.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={4}
      />
      <Hint>Enter 1–1440 minutes of focus. Set the break to 0 to skip it.</Hint>
      {linked && (
        <Hint>
          Editing this routine also updates the target for linked timer habits from today.
        </Hint>
      )}
      {current && data.routines.length > 1 && (
        <Button
          label="Delete routine"
          variant="danger"
          icon={Trash2}
          onPress={() =>
            Confirm(
              'Delete this routine?',
              'Linked habits will keep their focus duration.',
              'Delete',
              () => {
                if (
                  change((d) => {
                    const routines = d.routines.filter((r) => r.id !== id);
                    return {
                      ...d,
                      routines,
                      prefs: {
                        ...d.prefs,
                        selectedRoutine:
                          d.prefs.selectedRoutine === id ? routines[0].id : d.prefs.selectedRoutine,
                      },
                      habits: d.habits.map((h) =>
                        h.routineId === id ? { ...h, routineId: undefined } : h,
                      ),
                    };
                  })
                )
                  back();
              },
            )
          }
        />
      )}
    </Screen>
  );
}
