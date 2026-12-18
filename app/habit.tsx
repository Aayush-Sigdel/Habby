import { useMemo, useState } from 'react';
import { Alert, useWindowDimensions, View } from 'react-native';
import { archiveHabit, saveHabit } from '@/domain/edits';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AlarmClock,
  Archive,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Hash,
  Timer,
  Trash2,
} from '@/components/icons';
import { useFlow } from '@/store';
import { everyday, formatDay, weekLabels } from '@/domain/dates';
import { glyphs, tones, uid, type Habit } from '@/domain/model';
import { changeRule, ruleOn } from '@/domain/habits';
import { askForAlerts } from '@/services/alerts';
import { calendarDraft } from '@/services/device';
import { TimeField } from '@/components/DateField';
import { glyph, templates } from '@/components/habitIcons';
import {
  back,
  Badge,
  Button,
  Card,
  Chip,
  Confirm,
  Field,
  Header,
  Hint,
  IconButton,
  Label,
  Row,
  s,
  Screen,
  Tap,
  Toggle,
  tones as palette,
  useTheme,
  white,
  ink,
} from '@/components/ui';
const kinds = [
  ['check', 'Check', Check],
  ['counter', 'Count', Hash],
  ['timer', 'Timer', Timer],
] as const;
const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const tapDay = (days: number[], i: number) =>
  days.includes(i) ? days.filter((n) => i !== n) : [...days, i].sort();
// A Habby habit could change type without removing its old counter. Keep
// those entries readable separately, even after the current habit is edited.
function EarlierCounts({ history }: { history: NonNullable<Habit['legacyCounts']> }) {
  const dates = useMemo(() => Object.keys(history.log).sort().reverse(), [history.log]);
  const [index, pick] = useState(0);
  const day = dates[index];
  if (!day) return null;
  return (
    <Card>
      <Label weight="heavy">Earlier counts</Label>
      <Hint>These amounts are from before you changed how you track this habit.</Hint>
      <Row between>
        <IconButton
          icon={ChevronLeft}
          label="Older entry"
          disabled={index >= dates.length - 1}
          onPress={() => pick(index + 1)}
        />
        <View style={[s.flex, s.center]} accessibilityLiveRegion="polite">
          <Hint>{formatDay(day, { year: 'numeric', month: 'short', day: 'numeric' })}</Hint>
          <Label style={{ textAlign: 'center' }}>
            {history.log[day]} {history.unit}
          </Label>
        </View>
        <IconButton
          icon={ChevronRight}
          label="Newer entry"
          disabled={!index}
          onPress={() => pick(index - 1)}
        />
      </Row>
    </Card>
  );
}

export default function Editor() {
  const { data, change, today, notify } = useFlow();
  const { action, gap } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  // Seven 48 dp targets, 40 dp screen gutters, two borders and 6 dp on either side.
  const wrapDays = width < 390 || fontScale > 1.4;
  const { id, template } = useLocalSearchParams<{ id?: string; template?: string }>();
  const current = data.habits.find((h) => h.id === id);
  const suggestion = templates[Number(template)];
  const initial = current ? ruleOn(current, today) : undefined;
  const [title, name] = useState(current?.title ?? suggestion?.title ?? '');
  const [icon, selectIcon] = useState<Habit['icon']>(current?.icon ?? suggestion?.icon ?? 'leaf');
  const [tone, selectTone] = useState<Habit['tone']>(current?.tone ?? suggestion?.tone ?? 'mint');
  const [kind, selectKind] = useState<Habit['kind']>(current?.kind ?? suggestion?.kind ?? 'check');
  const [target, setTarget] = useState(String(initial?.target ?? suggestion?.target ?? 1));
  const [unit, setUnit] = useState(current?.unit ?? suggestion?.unit ?? 'times');
  const [days, setDays] = useState(initial?.days ?? everyday);
  const [flexible, setFlexible] = useState(!!initial?.weekly);
  const [weeklyTarget, setWeeklyTarget] = useState(initial?.weekly ?? 3);
  const weekly = flexible ? weeklyTarget : undefined;
  const [reminder, remind] = useState(current?.reminder);
  const [busy, setBusy] = useState(false);
  const [routineId, link] = useState(current?.routineId);
  const scheduledDays = weekly ? everyday : days;
  const max = kind === 'timer' ? 1440 : 99999;
  const valid =
    !!title.trim() &&
    !!scheduledDays.length &&
    (kind === 'check' || (Number.isInteger(+target) && +target > 0 && +target <= max)) &&
    (kind !== 'counter' || !!unit.trim());
  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    const when = reminder !== undefined && (await askForAlerts()) ? reminder : undefined;
    const rule = {
      days: scheduledDays,
      target: kind === 'check' ? 1 : +target,
      from: today,
      weekly,
    };
    const value: Habit = {
      ...current,
      id: current?.id ?? uid(),
      title: title.trim(),
      icon,
      tone,
      kind,
      unit: kind === 'counter' ? unit.trim() : kind === 'timer' ? 'min' : 'times',
      rules: current && current.kind === kind ? changeRule(current, rule) : [rule],
      log: current?.log ?? {},
      routineId: kind === 'timer' ? routineId : undefined,
      reminder: when,
    };
    let changedWhileEditing = false;
    const saved = change((d) => {
      const next = saveHabit(d, value, !!current);
      changedWhileEditing = next === d;
      return next;
    });
    if (changedWhileEditing)
      Alert.alert(
        'Habit updated elsewhere',
        'Your latest check-ins are safe. Reopen this habit to edit its current settings.',
      );
    setBusy(false);
    if (saved) {
      if (reminder !== undefined && when === undefined) notify('Habit saved without a reminder');
      if (!data.prefs.onboarded) {
        router.dismissAll();
        router.replace('/(main)/home');
      } else back();
    }
  }
  function remove(archive: boolean) {
    Confirm(
      archive ? 'Archive habit?' : 'Delete habit?',
      archive
        ? 'Hide this habit starting today. Previous days stay in your calendar.'
        : 'Its check-ins will be permanently deleted.',
      archive ? 'Archive' : 'Delete',
      () => {
        if (
          change((d) =>
            archive && current
              ? archiveHabit(d, current.id, today)
              : { ...d, habits: d.habits.filter((h) => h.id !== id) },
          )
        )
          back();
      },
    );
  }
  const running = !!id && data.session?.habitId === id;
  const hasEntries = !!current && Object.keys(current.log).length > 0;
  const fixedUnit = hasEntries && current.kind === 'counter';
  return (
    <Screen
      top={<Header title={current ? 'Edit habit' : 'New habit'} goBack />}
      footer={
        <Button
          onPress={submit}
          disabled={!valid || busy || running}
          label={current ? 'Save changes' : 'Create habit'}
        />
      }
    >
      <Row>
        <Badge icon={glyph[icon]} tone={tone} size={54} />
        <View style={s.flex}>
          <Field
            label="Habit name"
            value={title}
            onChangeText={name}
            placeholder="e.g. Walk after lunch"
            maxLength={256}
            returnKeyType="done"
          />
        </View>
      </Row>
      {running && (
        <Hint>
          {data.session?.phase === 'break'
            ? 'Finish or skip the break in Focus before editing this habit.'
            : 'Finish or end the session in Focus before editing this habit.'}
        </Hint>
      )}
      <View style={s.stack}>
        <Label weight="heavy">How will you track it?</Label>
        <Row gap={6}>
          {kinds.map(([key, label, Icon]) => (
            <Chip
              key={key}
              selected={key === kind}
              label={label}
              icon={Icon}
              style={{ flex: 1, paddingHorizontal: 3 }}
              disabled={hasEntries && key !== kind}
              onPress={() => {
                if (kind !== key) {
                  selectKind(key);
                  setTarget(key === 'timer' ? '10' : key === 'counter' ? '3' : '1');
                  setUnit('times');
                  link(undefined);
                }
              }}
            />
          ))}
        </Row>
        {kind !== 'check' && (
          <Row>
            <View style={s.flex}>
              <Field
                label={kind === 'timer' ? 'Minutes per day' : 'Daily target'}
                keyboardType="number-pad"
                value={target}
                onChangeText={(t) => {
                  setTarget(t.replace(/\D/g, ''));
                  link(undefined);
                }}
                maxLength={5}
              />
            </View>
            {kind === 'counter' && (
              <View style={s.flex}>
                <Field
                  label="Unit"
                  value={unit}
                  editable={!fixedUnit}
                  accessibilityState={{ disabled: fixedUnit }}
                  style={fixedUnit ? { backgroundColor: '#F2F5F3' } : undefined}
                  onChangeText={setUnit}
                  placeholder="glasses"
                  maxLength={48}
                />
              </View>
            )}
          </Row>
        )}
        {fixedUnit && (
          <Hint>Past entries use this unit. For a different unit, start a new habit.</Hint>
        )}
        {kind !== 'check' && (!+target || +target > max) && (
          <Hint>Enter a whole number from 1 to {max}.</Hint>
        )}
        {kind === 'timer' && (
          <View style={s.wrap}>
            {data.routines.map((r) => (
              <Chip
                key={r.id}
                label={r.name + ' · ' + r.focus + 'm'}
                selected={routineId === r.id}
                onPress={() => {
                  setTarget(String(r.focus));
                  link(r.id);
                }}
              />
            ))}
          </View>
        )}
      </View>
      <Card>
        <Label weight="heavy">Repeat</Label>
        <View style={s.wrap}>
          <Chip label="Specific days" selected={!weekly} onPress={() => setFlexible(false)} />
          <Chip label="Weekly goal" selected={!!weekly} onPress={() => setFlexible(true)} />
        </View>
        <Row
          gap={0}
          style={{
            flexWrap: 'wrap',
            justifyContent: 'center',
            marginHorizontal: wrapDays ? 0 : 6 - gap,
          }}
        >
          {everyday.map((i) => {
            const selected = weekly ? weekly === i + 1 : days.includes(i);
            return (
              <Tap
                key={i}
                accessibilityLabel={weekly ? (i === 0 ? '1 day' : i + 1 + ' days') : dayNames[i]}
                accessibilityState={{ selected }}
                aria-pressed={process.env.EXPO_OS === 'web' ? selected : undefined}
                style={[s.center, { width: wrapDays ? '25%' : '14.285%', minWidth: 48 }]}
                onPress={() => (weekly ? setWeeklyTarget(i + 1) : setDays(tapDay(days, i)))}
              >
                <View
                  style={[
                    s.center,
                    {
                      borderRadius: 18,
                      width: '90%',
                      maxWidth: wrapDays ? 64 : 44,
                      minHeight: 40,
                      paddingVertical: 5,
                      backgroundColor: selected ? action : '#EFF3F1',
                    },
                  ]}
                >
                  <Label
                    size={14}
                    weight="heavy"
                    color={selected ? white : ink}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {weekly ? i + 1 : weekLabels[i].slice(0, 2)}
                  </Label>
                </View>
              </Tap>
            );
          })}
        </Row>
        <Hint>
          {weekly
            ? 'Complete on any ' +
              weekly +
              (weekly === 1 ? ' day' : ' days') +
              ' each week, starting Monday.'
            : days.length === 0
              ? 'Choose at least one day.'
              : days.length === 7
                ? 'Every day'
                : days.map((n) => weekLabels[n]).join(' · ')}
        </Hint>
        <View style={s.line} />
        <Toggle
          label="Reminder"
          detail="On scheduled days"
          value={reminder !== undefined}
          onValueChange={(v) => remind(v ? 540 : undefined)}
        />
        {reminder !== undefined && (
          <Row>
            <AlarmClock color={action} size={22} />
            <TimeField minutes={reminder} onChange={remind} />
          </Row>
        )}
      </Card>
      <View style={s.stack}>
        <Label weight="heavy">Color & icon</Label>
        <Row between gap={0}>
          {tones.map((t) => (
            <Tap
              key={t}
              accessibilityLabel={t}
              accessibilityState={{ selected: t === tone }}
              style={[s.flex, s.center]}
              onPress={() => selectTone(t)}
            >
              <View
                style={[
                  s.center,
                  {
                    height: 36,
                    width: 36,
                    borderRadius: 20,
                    backgroundColor: palette[t][0],
                    borderWidth: t === tone ? 2 : 0,
                    borderColor: palette[t][1],
                  },
                ]}
              >
                {t === tone && <Check color={palette[t][1]} size={18} />}
              </View>
            </Tap>
          ))}
        </Row>
        <View style={s.wrap}>
          {glyphs.map((g) => (
            <Tap
              key={g}
              accessibilityLabel={g + ' icon'}
              accessibilityState={{ selected: g === icon }}
              style={{
                borderRadius: 19,
                borderWidth: 2,
                borderColor: g === icon ? action : 'transparent',
              }}
              onPress={() => selectIcon(g)}
            >
              <Badge icon={glyph[g]} tone={tone} />
            </Tap>
          ))}
        </View>
      </View>
      {current?.legacyCounts && <EarlierCounts history={current.legacyCounts} />}
      {current && (
        <>
          <Button
            label="Create a calendar event"
            variant="plain"
            icon={CalendarPlus}
            disabled={!valid || busy}
            onPress={() =>
              calendarDraft(title, {
                days: scheduledDays,
                minutes: reminder,
                duration: kind === 'timer' ? Number(target) : undefined,
              })
            }
          />
          {!current.archived && (
            <Button
              label="Archive habit"
              icon={Archive}
              variant="soft"
              disabled={running}
              onPress={() => remove(true)}
            />
          )}
          <Button
            label="Delete habit"
            icon={Trash2}
            variant="danger"
            disabled={running}
            onPress={() => remove(false)}
          />
        </>
      )}
    </Screen>
  );
}
