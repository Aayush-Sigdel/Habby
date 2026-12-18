import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pencil } from './icons';
import { useFlow } from '@/store';
import { record } from '@/domain/habits';
import { formatDay } from '@/domain/dates';
import type { Habit } from '@/domain/model';
import { glyph } from './habitIcons';
import {
  Badge,
  Button,
  Hint,
  Label,
  Row,
  Tap,
  danger,
  edge,
  useTypeface,
  ink,
  s,
  useTheme,
  white,
} from './ui';

type Counter = {
  habit: Habit;
  day: string;
  target: number;
  value: number;
};

export function CountEditor({ habit, day, target, value }: Counter) {
  const { log, notify } = useFlow();
  const { action, tint } = useTheme();
  const [open, setOpen] = useState(false);
  const pending = useRef<{ previous: number; total: number } | null>(null);

  // log handles completion and its Undo. For other totals, wait for the
  // persisted value before offering Undo, since log can fail without throwing.
  useEffect(() => {
    if (open) return;
    const saved = pending.current;
    pending.current = null;
    if (!saved || value !== saved.total) return;
    // A lowered goal can leave an older total above the permitted range.
    // Don't offer an Undo that would silently truncate that original value.
    notify(
      'Total updated',
      saved.previous <= target ? (d) => record(d, habit.id, day, saved.previous) : undefined,
    );
  }, [open, value, habit.id, day, target, notify]);

  function save(total: number) {
    if (total < target || value > target) pending.current = { previous: value, total };
    log(habit, day, total);
    setOpen(false);
  }

  return (
    <>
      <Tap
        accessibilityLabel={'Set total for ' + habit.title}
        accessibilityHint={value + ' of ' + target + ' ' + habit.unit}
        style={{ minWidth: 48, maxWidth: '70%' }}
        onPress={() => setOpen(true)}
      >
        <Row
          gap={6}
          style={{
            backgroundColor: tint,
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 6,
          }}
        >
          <Label
            color={action}
            size={14}
            weight="heavy"
            numberOfLines={2}
            style={{ flexShrink: 1 }}
          >
            {value + ' / ' + target + ' ' + habit.unit}
          </Label>
          <Pencil size={14} color={action} />
        </Row>
      </Tap>
      {open && (
        <CountDialog
          habit={habit}
          day={day}
          value={value}
          target={target}
          cancel={() => setOpen(false)}
          save={save}
        />
      )}
    </>
  );
}

function CountDialog({
  habit,
  day,
  value,
  target,
  cancel,
  save,
}: Counter & {
  cancel: () => void;
  save: (total: number) => void;
}) {
  const { today, motion } = useFlow();
  const { action, tint, radius } = useTheme();
  const safe = useSafeAreaInsets();
  const typeface = useTypeface('black');
  const field = useRef<TextInputInstance>(null);
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const [compact, setCompact] = useState(false);
  const total = Number(draft);
  const valid = /^[0-9]+$/.test(draft) && total <= target;
  const canSave = valid && total !== value;
  const submit = () => {
    if (canSave) save(total);
  };
  const guidance = 'Enter a whole number from 0 to ' + target + '.';

  return (
    <Modal
      visible
      transparent
      accessibilityLabel={'Set total for ' + habit.title}
      animationType={motion ? 'fade' : 'none'}
      onRequestClose={cancel}
      onShow={() => field.current?.focus()}
    >
      <KeyboardAvoidingView behavior="padding" style={[s.flex, { backgroundColor: '#142F4080' }]}>
        <Pressable
          accessible={false}
          tabIndex={-1}
          style={StyleSheet.absoluteFill}
          onPress={cancel}
        />
        <View
          pointerEvents="box-none"
          onLayout={({ nativeEvent }) =>
            setCompact(nativeEvent.layout.height - safe.top - safe.bottom < 340)
          }
          style={[
            s.flex,
            s.center,
            { paddingHorizontal: 16, paddingTop: safe.top + 8, paddingBottom: safe.bottom + 8 },
          ]}
        >
          <View
            accessibilityViewIsModal
            style={{
              width: '100%',
              maxWidth: 400,
              flexShrink: 1,
              backgroundColor: white,
              borderRadius: radius,
              overflow: 'hidden',
            }}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: compact ? 14 : 20, gap: compact ? 10 : 18 }}
            >
              <Row>
                <Badge icon={glyph[habit.icon]} tone={habit.tone} size={44} />
                <View style={s.flex}>
                  <Label
                    accessibilityRole="header"
                    weight="black"
                    size={20}
                    numberOfLines={compact ? 1 : 2}
                  >
                    {habit.title}
                  </Label>
                  <Hint>
                    {day === today
                      ? 'Today · ' + formatDay(day)
                      : formatDay(day, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                  </Hint>
                </View>
              </Row>
              <View style={{ gap: 6 }}>
                <Label weight="heavy" size={15}>
                  Total
                </Label>
                <Row
                  gap={8}
                  style={{
                    borderRadius: 16,
                    borderWidth: 2,
                    borderColor: !valid ? danger : focused ? action : edge,
                    paddingHorizontal: 14,
                  }}
                >
                  <TextInput
                    ref={field}
                    accessibilityLabel="Total"
                    accessibilityHint={guidance}
                    selectTextOnFocus
                    autoCorrect={false}
                    autoComplete="off"
                    spellCheck={false}
                    inputMode="numeric"
                    keyboardType="number-pad"
                    returnKeyType="done"
                    submitBehavior="submit"
                    onSubmitEditing={submit}
                    value={draft}
                    onChangeText={setDraft}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    selectionColor={tint}
                    cursorColor={action}
                    underlineColorAndroid="transparent"
                    style={[
                      s.flex,
                      typeface,
                      {
                        outlineStyle: 'solid',
                        outlineWidth: 0,
                        color: ink,
                        fontSize: 28,
                        minWidth: 0,
                        minHeight: compact ? 52 : 60,
                        paddingVertical: 8,
                      },
                    ]}
                  />
                  <Hint numberOfLines={2} style={{ maxWidth: '48%', flexShrink: 1 }}>
                    {'/ ' + target + ' ' + habit.unit}
                  </Hint>
                </Row>
                {!valid && (
                  <Label accessibilityLiveRegion="polite" color={danger} size={14}>
                    {guidance}
                  </Label>
                )}
              </View>
              <Row>
                <Button
                  style={[s.flex, { paddingHorizontal: 6 }]}
                  label="Cancel"
                  variant="soft"
                  onPress={cancel}
                />
                <Button
                  style={[s.flex, { paddingHorizontal: 6 }]}
                  label="Save total"
                  disabled={!canSave}
                  onPress={submit}
                />
              </Row>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
