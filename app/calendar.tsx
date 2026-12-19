import { useState, useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { sunWeek } from '@/domain/sun';
import { ChevronLeft, ChevronRight, Clock3, CircleCheck, Sun } from '@/components/icons';
import { useFlow } from '@/store';
import {
  asDate,
  dateKey,
  isDay,
  formatDay,
  week,
  monthGrid,
  weekLabels,
  shift,
  duration,
} from '@/domain/dates';
import { offScheduleEntries } from '@/domain/edits';
import { progress } from '@/domain/habits';
import {
  Header,
  Card,
  Chip,
  Hint,
  IconButton,
  Label,
  Row,
  s,
  Tap,
  Title,
  Toast,
  useTheme,
  white,
  ink,
  secondary,
} from '@/components/ui';
import { ListScreen, dayPadding } from '@/components/ListScreen';
import { HabitRow } from '@/components/HabitRow';
const modes = ['Day', 'Week', 'Month'] as const;
export default function Calendar() {
  const { data, today } = useFlow();
  const { action, tint, gap } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const paddingHorizontal = dayPadding(width);
  const gridBleed = Math.min(gap, Math.max(0, (380 + 2 * gap - width) / 2));
  const { day, view } = useLocalSearchParams<{ day?: string; view?: string }>();
  const [selected, pick] = useState(() => (day && isDay(day) ? day : today));
  const [mode, show] = useState<(typeof modes)[number]>(
    day ? 'Day' : view === 'week' ? 'Week' : 'Month',
  );
  const month = mode === 'Month';
  const { habits, focus } = data;
  const { days, dates, totals } = useMemo(() => {
    const days = month ? monthGrid(selected) : mode === 'Week' ? week(selected) : [selected];
    const dates = new Map(days.map((d) => [d, progress(habits, d)]));
    const range = days.filter(
      (d) => (!month || d.slice(0, 7) === selected.slice(0, 7)) && d <= today,
    );
    const totals = range.reduce(
      (t, d) => {
        const p = dates.get(d)!;
        return { done: t.done + p.complete, due: t.due + p.total, time: t.time + (focus[d] ?? 0) };
      },
      { done: 0, due: 0, time: 0 },
    );
    return { days, dates, totals };
  }, [mode, month, selected, today, habits, focus]);
  const suns = sunWeek(focus, selected, today);
  const current = dates.get(selected)!;
  const extra = useMemo(() => offScheduleEntries(habits, selected), [habits, selected]);
  const earlierCounts = useMemo(
    () =>
      habits.flatMap((h) => {
        const history = h.legacyCounts;
        return history?.log[selected]
          ? [{ id: h.id, title: h.title, amount: history.log[selected], unit: history.unit }]
          : [];
      }),
    [habits, selected],
  );
  const tasks = useMemo(
    () => data.lists.flatMap((l) => l.items.filter((t) => t.date === selected)),
    [data.lists, selected],
  );
  const selectedTitle = formatDay(selected, { weekday: 'short', month: 'short', day: 'numeric' });
  const label = month
    ? formatDay(selected, { year: 'numeric', month: 'long' })
    : mode === 'Week'
      ? formatDay(days[0]) + ' – ' + formatDay(days[6])
      : selectedTitle;
  function move(delta: number) {
    if (!month) {
      pick(shift(selected, delta * (mode === 'Week' ? 7 : 1)));
      return;
    }
    const d = asDate(selected);
    d.setMonth(d.getMonth() + delta, 1);
    pick(dateKey(d));
  }
  return (
    <View style={s.flex}>
      <ListScreen
        dayGrid
        items={[...current.fixed, ...current.flexible]}
        top={
          <Header
            title="Progress"
            goBack
            actions={
              <Tap onPress={() => pick(today)}>
                <Label color={action}>Today</Label>
              </Tap>
            }
          />
        }
        header={
          <View style={{ gap: 18, paddingHorizontal }}>
            <Row gap={6}>
              {modes.map((key) => (
                <Chip
                  key={key}
                  style={s.flex}
                  onPress={() => show(key)}
                  label={key}
                  selected={mode === key}
                />
              ))}
            </Row>
            <Card style={{ marginHorizontal: -paddingHorizontal }}>
              <Row between>
                <IconButton
                  label={'Previous ' + mode}
                  icon={ChevronLeft}
                  onPress={() => move(-1)}
                />
                <Label weight="black" size={17} style={{ flexShrink: 1, textAlign: 'center' }}>
                  {label}
                </Label>
                <IconButton label={'Next ' + mode} icon={ChevronRight} onPress={() => move(1)} />
              </Row>
              {mode !== 'Day' && (
                <>
                  <Row gap={0} style={{ marginHorizontal: -gridBleed }}>
                    {weekLabels.map((w) => (
                      <Label
                        key={w}
                        color={secondary}
                        size={12}
                        adjustsFontSizeToFit
                        numberOfLines={1}
                        style={{ flex: 1, textAlign: 'center' }}
                      >
                        {w}
                      </Label>
                    ))}
                  </Row>
                  <View
                    style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gridBleed }}
                  >
                    {days.map((d) => {
                      const p = dates.get(d)!;
                      const partial =
                        p.fixed.some((h) => h.log[d] > 0) || p.flexible.some((h) => h.log[d] > 0);
                      const full = !!p.total && p.complete === p.total;
                      const outside = month && d.slice(0, 7) !== selected.slice(0, 7);
                      const color = full ? white : d > today || outside ? secondary : ink;
                      return (
                        <Tap
                          key={d}
                          accessibilityLabel={
                            formatDay(d) +
                            ' · ' +
                            p.complete +
                            ' of ' +
                            p.total +
                            ' scheduled' +
                            (partial && !full ? ', some progress' : '')
                          }
                          accessibilityState={{ selected: selected === d }}
                          onPress={() => pick(d)}
                          style={[s.center, { width: '14.285%' }]}
                        >
                          <View
                            style={[
                              s.center,
                              {
                                width: '95%',
                                maxWidth: 42,
                                height: 42,
                                borderRadius: 14,
                                borderWidth: d === selected ? 2 : 0,
                                borderColor: ink,
                                backgroundColor: full
                                  ? action
                                  : partial
                                    ? tint
                                    : outside
                                      ? white
                                      : '#F2F5F3',
                              },
                            ]}
                          >
                            <Label
                              size={15}
                              adjustsFontSizeToFit
                              numberOfLines={1}
                              weight={d === today ? 'black' : outside ? 'text' : 'bold'}
                              color={color}
                            >
                              {Number(d.slice(-2))}
                            </Label>
                            {d === today && (
                              <View
                                style={{
                                  position: 'absolute',
                                  bottom: 3,
                                  height: 4,
                                  width: 4,
                                  borderRadius: 2,
                                  backgroundColor: color,
                                }}
                              />
                            )}
                          </View>
                        </Tap>
                      );
                    })}
                  </View>
                  <Row style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                    <Row gap={5}>
                      <View
                        style={{ height: 10, width: 10, borderRadius: 5, backgroundColor: action }}
                      />
                      <Hint>All due done</Hint>
                    </Row>
                    <Row gap={5}>
                      <View
                        style={{
                          height: 10,
                          width: 10,
                          borderRadius: 5,
                          backgroundColor: tint,
                          borderWidth: 1,
                          borderColor: action,
                        }}
                      />
                      <Hint>Some progress</Hint>
                    </Row>
                  </Row>
                </>
              )}
              <View style={s.line} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                <View style={{ flexGrow: 1, flexBasis: Math.min(144 * fontScale, 240) }}>
                  <Row gap={6}>
                    <CircleCheck size={18} color={action} />
                    <Label weight="black" size={18} style={{ flexShrink: 1 }}>
                      {totals.done} / {totals.due}
                    </Label>
                  </Row>
                  <Hint>Scheduled habits</Hint>
                </View>
                <View style={{ flexGrow: 1, flexBasis: Math.min(144 * fontScale, 240) }}>
                  <Row gap={6}>
                    <Clock3 size={18} color={action} />
                    <Label weight="black" size={18} style={{ flexShrink: 1 }}>
                      {duration(totals.time)}
                    </Label>
                  </Row>
                  <Hint>Focus time</Hint>
                </View>
              </View>
              {mode === 'Week' && (
                <View style={{ gap: 8 }}>
                  <View style={s.line} />
                  <Row gap={6}>
                    <Sun size={19} color="#AE6309" fill="#FFD771" />
                    <Label weight="heavy">Focus days · {suns.count}</Label>
                  </Row>
                  <Hint>
                    Finish a focus session to earn one sun for that day. Your suns stay even if you
                    miss a day.
                  </Hint>
                  <Row gap={0}>
                    {suns.days.map(({ date, seconds }, index) => (
                      <View
                        key={date}
                        style={[s.flex, s.center, { gap: 3 }]}
                        accessible
                        accessibilityLabel={formatDay(date) + ' ' + duration(seconds)}
                      >
                        <Label size={12} color={secondary}>
                          {weekLabels[index]}
                        </Label>
                        {seconds ? (
                          <Sun size={21} fill="#FFCF67" color="#AE6309" />
                        ) : (
                          <View
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: secondary,
                            }}
                          />
                        )}
                      </View>
                    ))}
                  </Row>
                </View>
              )}
            </Card>
            <View style={s.stack}>
              <Title>{selected === today ? 'Today' : selectedTitle}</Title>
              {selected < today && (
                <Hint>
                  Tap to correct a past check-in. A manual timer check-in won’t add focus minutes.
                </Hint>
              )}
              {!current.fixed.length && !current.flexible.length && (
                <Hint>No habits scheduled.</Hint>
              )}
            </View>
          </View>
        }
        render={(h, i) => (
          <View style={[s.stack, { paddingHorizontal }]}>
            {i === current.fixed.length && <Title>Flexible this week</Title>}
            <HabitRow habit={h} day={selected} readOnly={selected > today} />
          </View>
        )}
        footer={
          <View style={{ gap: 18, paddingTop: 18, paddingHorizontal }}>
            {!!extra.length && (
              <Card>
                <Title>Other check-ins</Title>
                <Hint>
                  These entries were logged before a schedule change or archive. They’re saved
                  separately from your scheduled total.
                </Hint>
                {extra.map((h) => (
                  <Row key={h.id} between>
                    <Label style={s.flex}>{h.title}</Label>
                    <Hint>{h.kind === 'check' ? 'Done' : h.log[selected] + ' ' + h.unit}</Hint>
                  </Row>
                ))}
              </Card>
            )}
            {!!earlierCounts.length && (
              <Card>
                <Title>Earlier counts</Title>
                <Hint>
                  These amounts were saved before the habit type changed. They stay separate from
                  check-ins and focus time.
                </Hint>
                {earlierCounts.map(({ id, title, amount, unit }) => (
                  <View key={id} style={{ gap: 4 }}>
                    <Label>{title}</Label>
                    <Hint>{amount + ' ' + unit}</Hint>
                  </View>
                ))}
              </Card>
            )}
            {!!tasks.length && (
              <Card>
                <Title>Tasks due</Title>
                {tasks.map((t) => (
                  <Label
                    key={t.id}
                    style={{ textDecorationLine: t.done ? 'line-through' : 'none' }}
                  >
                    {t.title}
                  </Label>
                ))}
              </Card>
            )}
          </View>
        }
      />
      <Toast />
    </View>
  );
}
