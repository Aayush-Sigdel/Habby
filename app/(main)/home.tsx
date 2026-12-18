import { useEffect, useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { CalendarDays, Settings2, Play, ChevronRight, Timer } from '@/components/icons';
import { useFlow } from '@/store';
import { formatDay, week, weekLabels } from '@/domain/dates';
import { progress, done, scheduled } from '@/domain/habits';
import type { Data, List, Task } from '@/domain/model';
import { Meadow, Sprout } from '@/components/Sprout';
import { HabitRow, newHabit } from '@/components/HabitRow';
import { ListScreen, dayPadding } from '@/components/ListScreen';
import { SessionClock } from '@/components/SessionClock';
import {
  Add,
  Button,
  Card,
  CheckButton,
  Header,
  Hint,
  IconButton,
  Label,
  LinkRow,
  Row,
  Tap,
  Title,
  useTheme,
  white,
  s,
  ink,
  secondary,
  danger,
} from '@/components/ui';
import { templates, glyph } from '@/components/habitIcons';
function calendar(day: string) {
  router.push({ pathname: '/calendar', params: { day } });
}
const pinnedLimit = 5;
function pinnedOverview(lists: List[], today: string) {
  const overdue: { list: List; task: Task }[] = [];
  const due: typeof overdue = [];
  const undated: typeof overdue = [];
  let hasPins = false;
  let total = 0;
  for (const list of lists) {
    if (!list.pinned || list.type !== 'list') continue;
    hasPins = true;
    for (const task of list.items) {
      if (task.done || (task.date && task.date > today)) continue;
      const group = !task.date ? undated : task.date === today ? due : overdue;
      if (group.length < pinnedLimit) group.push({ list, task });
      total++;
    }
  }
  const pending = [...overdue, ...due, ...undated].slice(0, pinnedLimit);
  return { hasPins, pending, more: total - pending.length };
}
function DailyProgress({ complete, total }: { complete: number; total: number }) {
  const { motion } = useFlow();
  const { action } = useTheme();
  const fraction = complete / total;
  const animated = useSharedValue(fraction);
  useEffect(() => {
    animated.value = motion
      ? withTiming(fraction, { duration: 360, easing: Easing.out(Easing.cubic) })
      : fraction;
  }, [fraction, animated, motion]);
  const fill = useAnimatedStyle(() => ({ width: `${100 * animated.value}%` as const }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Today’s habits"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={complete}
      style={{ height: 9, borderRadius: 7, backgroundColor: '#FFFFFFCC', marginTop: 9 }}
    >
      <Animated.View style={[{ height: 9, borderRadius: 7, backgroundColor: action }, fill]} />
    </View>
  );
}
export default function Home() {
  const { width } = useWindowDimensions();
  const paddingHorizontal = dayPadding(width);
  const { today, data, celebrate, change, notify } = useFlow();
  const { action, radius, gap } = useTheme();
  const { habits, lists, session } = data;
  const { fixed, flexible, complete, total } = useMemo(
    () => progress(habits, today),
    [habits, today],
  );
  const hasHabits = habits.some((h) => !h.archived);
  const allDone = total > 0 && complete === total;
  const onlyWeekly = total === 0 && flexible.length > 0;
  const { hasPins, pending, more } = useMemo(() => pinnedOverview(lists, today), [lists, today]);
  function completeTask(listId: string, taskId: string) {
    const setDone = (done: boolean) => (d: Data) => ({
      ...d,
      lists: d.lists.map((list) =>
        list.id === listId
          ? {
              ...list,
              items: list.items.map((task) => (task.id === taskId ? { ...task, done } : task)),
            }
          : list,
      ),
    });
    if (change(setDone(true))) notify('Task complete', setDone(false));
  }
  const days = useMemo(
    () =>
      week(today).map((day) => ({
        day,
        label: formatDay(day),
        any: day <= today && habits.some((h) => h.log[day] && scheduled(h, day) && done(h, day)),
      })),
    [habits, today],
  );
  const detail = allDone
    ? 'You did it!'
    : !hasHabits
      ? 'Let’s get started'
      : onlyWeekly
        ? 'Go at your pace'
        : !total
          ? 'A day to recharge'
          : complete
            ? 'Nice progress'
            : 'One step at a time';
  return (
    <ListScreen
      dayGrid
      tab
      gap={10}
      items={[...fixed, ...flexible]}
      header={
        <View style={{ gap: gap + 2, paddingHorizontal }}>
          <Header
            title="Today"
            subtitle={formatDay(today, { weekday: 'long', month: 'long', day: 'numeric' })}
            actions={
              <Row gap={8}>
                <IconButton
                  label="Calendar and progress"
                  icon={CalendarDays}
                  onPress={() => calendar(today)}
                />
                <IconButton
                  label="Settings"
                  icon={Settings2}
                  onPress={() => router.push('/settings')}
                />
              </Row>
            }
          />
          <Row gap={width < 390 ? 0 : 2} between style={{ marginHorizontal: -paddingHorizontal }}>
            {days.map(({ day, label, any }, i) => {
              const selected = day === today;
              return (
                <Tap
                  key={day}
                  accessibilityLabel={'View ' + label}
                  accessibilityState={{ selected }}
                  onPress={() => calendar(day)}
                  style={[
                    s.flex,
                    s.center,
                    {
                      gap: 2,
                      minHeight: 72,
                      borderRadius: 19,
                      backgroundColor: selected ? action : 'transparent',
                    },
                  ]}
                >
                  <Label
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    size={12}
                    weight="heavy"
                    color={selected ? '#D2F6EB' : secondary}
                  >
                    {weekLabels[i]}
                  </Label>
                  <Label
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    size={17}
                    weight="black"
                    color={selected ? white : ink}
                  >
                    {Number(day.slice(-2))}
                  </Label>
                  <View
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 3,
                      backgroundColor: any ? (selected ? white : action) : 'transparent',
                    }}
                  />
                </Tap>
              );
            })}
          </Row>
          <View
            style={{
              borderRadius: radius + 3,
              backgroundColor: '#D5F3E8',
              overflow: 'hidden',
              padding: 20,
              minHeight: 140,
              justifyContent: 'center',
            }}
          >
            <Meadow mini />
            <View style={{ position: 'absolute', right: '4%', bottom: '12%' }}>
              <Sprout
                size={Math.min(108, Math.round((width - 40) * 0.29))}
                mood={allDone ? 'cheer' : total ? 'happy' : 'hello'}
                play={celebrate}
              />
            </View>
            <View style={{ width: '64%', gap: 5 }}>
              <Label size={14} color="#245B50" weight="heavy">
                {detail}
              </Label>
              <Label weight="black" size={25}>
                {total
                  ? complete + ' of ' + total + ' done'
                  : onlyWeekly
                    ? 'Weekly goals'
                    : hasHabits
                      ? 'Rest day'
                      : 'Start small'}
              </Label>
              {total > 0 ? (
                <DailyProgress complete={complete} total={total} />
              ) : (
                <Hint>
                  {onlyWeekly
                    ? 'Choose a habit below.'
                    : hasHabits
                      ? 'Nothing due today.'
                      : 'Pick your first habit.'}
                </Hint>
              )}
            </View>
          </View>
          {session && (
            <Tap
              style={{ backgroundColor: ink, borderRadius: radius, padding: 16 }}
              onPress={() => router.navigate('/(main)/focus')}
            >
              <Row>
                <Timer size={21} color="#A3ECD4" />
                <View style={s.flex}>
                  <Label color={white} numberOfLines={1}>
                    {session.phase === 'break' ? 'Break' : session.routine.name}
                  </Label>
                  <Label color="#ACD7D4" size={13}>
                    {session.deadline ? 'In progress' : 'Paused'}
                  </Label>
                </View>
                <SessionClock session={session} color={white} />
                <ChevronRight size={19} color={white} />
              </Row>
            </Tap>
          )}
          <View style={{ gap: 10 }}>
            <Title action={<Add label="Add habit" onPress={newHabit} />}>
              {!hasHabits ? 'Try a habit' : onlyWeekly ? 'This week' : 'My habits'}
            </Title>
            {!hasHabits ? (
              <Card style={{ paddingVertical: 4, gap: 0 }}>
                {templates.slice(0, 3).map((t, i) => (
                  <LinkRow
                    key={t.title}
                    label={t.title}
                    tone={t.tone}
                    icon={glyph[t.icon]}
                    detail={
                      t.kind === 'check' ? 'Check off each day' : t.target + ' ' + t.unit + ' a day'
                    }
                    onPress={() =>
                      router.push({ pathname: '/habit', params: { template: String(i) } })
                    }
                  />
                ))}
              </Card>
            ) : !total && !flexible.length ? (
              <Button
                label="View all habits"
                variant="soft"
                onPress={() => router.navigate('/(main)/habits')}
              />
            ) : null}
          </View>
        </View>
      }
      render={(h, i) => (
        <View style={{ gap: 10, paddingHorizontal }}>
          {i === fixed.length && !onlyWeekly && <Title>This week</Title>}
          <HabitRow habit={h} day={today} />
        </View>
      )}
      footer={
        <View style={{ gap: gap + 2, paddingTop: gap + 2, paddingHorizontal }}>
          {hasPins && (
            <View style={s.stack}>
              <Title
                action={
                  <Tap onPress={() => router.navigate('/(main)/tasks')}>
                    <Label color={action}>All lists</Label>
                  </Tap>
                }
              >
                Pinned tasks
              </Title>
              <Card style={{ gap: 4 }}>
                {pending.length ? (
                  pending.map(({ task, list }) => (
                    <Row key={list.id + ':' + task.id} gap={6}>
                      <CheckButton
                        label={'Complete ' + task.title}
                        checked={false}
                        onPress={() => completeTask(list.id, task.id)}
                      />
                      <View style={[s.flex, { paddingVertical: 4 }]}>
                        <Label numberOfLines={2}>{task.title}</Label>
                        <Hint numberOfLines={2}>
                          {task.date && (
                            <Label size={14} color={task.date === today ? action : danger}>
                              {task.date === today
                                ? 'Due today'
                                : 'Overdue · ' + formatDay(task.date)}{' '}
                              ·{' '}
                            </Label>
                          )}
                          {list.title}
                        </Hint>
                      </View>
                    </Row>
                  ))
                ) : (
                  <Hint>No tasks due today.</Hint>
                )}
                {more > 0 && <Hint>{more} more in All lists</Hint>}
              </Card>
            </View>
          )}
          {!session && (
            <Button
              label="Start a focus session"
              icon={Play}
              variant="soft"
              onPress={() => router.navigate('/(main)/focus')}
            />
          )}
        </View>
      }
    />
  );
}
