import { memo, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, Check } from '@/components/icons';
import { useFlow } from '@/store';
import {
  Add,
  Header,
  Hint,
  IconButton,
  Row,
  s,
  Label,
  Button,
  Card,
  Title,
  Tap,
  useTheme,
  secondary,
  white,
} from '@/components/ui';
import { ListScreen, dayPadding } from '@/components/ListScreen';
import { HabitRow, newHabit } from '@/components/HabitRow';
import { Sprout } from '@/components/Sprout';
import { restoreHabit, ruleOn, scheduleLabel, scheduled } from '@/domain/habits';
import { formatDay, week, weekLabels } from '@/domain/dates';
import type { Habit } from '@/domain/model';

function overviewDays(today: string) {
  return week(today).map((date, i) => ({ date, weekday: weekLabels[i], label: formatDay(date) }));
}

const styles = StyleSheet.create({
  week: { marginLeft: -8, marginRight: -4 },
  cell: { gap: 4, borderRadius: 14, paddingVertical: 5 },
  marker: { height: 22 },
  rest: { height: 2, width: 11, borderRadius: 1, backgroundColor: '#768C8B' },
  ring: {
    height: 20,
    width: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#638480',
    backgroundColor: white,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  future: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#768C8B' },
  full: { height: 22, width: 22, borderRadius: 11 },
});

function dayProgress(habit: Habit, date: string, today: string, action: string) {
  if (!scheduled(habit, date)) {
    return {
      status: date < habit.rules[0].from ? 'Before start' : 'Rest day',
      mark: <View style={styles.rest} />,
    };
  }
  if (date > today) {
    return { status: 'Upcoming', mark: <View style={[styles.ring, styles.future]} /> };
  }
  const rule = ruleOn(habit, date);
  const value = habit.log[date] ?? 0;
  if (value >= rule.target) {
    return {
      status: 'Done',
      mark: (
        <View style={[s.center, styles.full, { backgroundColor: action }]}>
          <Check color={white} size={15} strokeWidth={3} />
        </View>
      ),
    };
  }
  if (!value) {
    return {
      status: rule.weekly ? 'Flexible day' : 'Scheduled',
      mark: <View style={styles.ring} />,
    };
  }
  return {
    status: `Partial, ${value} of ${rule.target} ${habit.unit}`,
    mark: (
      <View style={[styles.ring, { borderColor: action }]}>
        <View
          style={{
            height: `${(100 * value) / rule.target}%`,
            minHeight: 3,
            backgroundColor: action,
          }}
        />
      </View>
    ),
  };
}

// Keep the seven cells stable when another habit or a task changes.
const HabitWeek = memo(function HabitWeek({
  habit,
  days,
  today,
  action,
  tint,
  padding,
}: {
  habit: Habit;
  days: ReturnType<typeof overviewDays>;
  today: string;
  action: string;
  tint: string;
  padding: number;
}) {
  const { width } = useWindowDimensions();
  const strip = width < 390 ? { marginLeft: -Math.min(12, padding), marginRight: -8 } : styles.week;
  return (
    <Row gap={0} style={strip}>
      {days.map(({ date, weekday, label }) => {
        const current = date === today;
        const { status, mark } = dayProgress(habit, date, today, action);
        return (
          <Tap
            key={date}
            accessibilityLabel={`${habit.title}, ${current ? 'Today, ' : ''}${weekday} ${label}, ${status}`}
            accessibilityHint="View this day in Progress"
            onPress={() => router.push({ pathname: '/calendar', params: { day: date } })}
            style={[s.flex, s.center, styles.cell, current && { backgroundColor: tint }]}
          >
            <Label
              size={12}
              weight={current ? 'black' : 'heavy'}
              color={current ? action : secondary}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {weekday}
            </Label>
            <View style={[s.center, styles.marker]}>{mark}</View>
          </Tap>
        );
      })}
    </Row>
  );
});

export default function Habits() {
  const { data, today, change } = useFlow();
  const { width } = useWindowDimensions();
  const { action, tint, gap } = useTheme();
  const days = useMemo(() => overviewDays(today), [today]);
  const active = data.habits.filter((h) => !h.archived);
  const archived = data.habits.filter((h) => h.archived);
  return (
    <ListScreen
      dayGrid
      tab
      items={[...active, ...archived]}
      header={
        <View style={{ gap: 18, paddingHorizontal: dayPadding(width) }}>
          <Header
            title="Habits"
            subtitle={active.length + ' active'}
            actions={
              <Row gap={8}>
                <IconButton
                  icon={CalendarDays}
                  label="Calendar"
                  onPress={() => router.push('/calendar')}
                />
                <Add label="Add habit" onPress={newHabit} />
              </Row>
            }
          />
          {active.length > 0 ? (
            <View style={s.stack}>
              <View style={{ gap: 3 }}>
                <Title
                  action={
                    <Hint>
                      {days[0].label} – {days[6].label}
                    </Hint>
                  }
                >
                  This week
                </Title>
                <Hint>Tap a habit to edit or a day for progress.</Hint>
              </View>
            </View>
          ) : (
            <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
              <Sprout mood="hello" size={128} />
              <Label size={23} weight="black">
                What will you try?
              </Label>
              <Hint>One small habit is enough to start.</Hint>
              <Button onPress={() => router.push('/choose')} label="Choose a habit" />
            </Card>
          )}
        </View>
      }
      render={(h, i) =>
        !h.archived ? (
          <HabitRow habit={h} day={today} manage>
            <HabitWeek
              habit={h}
              days={days}
              today={today}
              action={action}
              tint={tint}
              padding={gap}
            />
          </HabitRow>
        ) : (
          <View style={s.stack}>
            {i === active.length && <Title>Archived</Title>}
            <Card>
              <Row>
                <View style={s.flex}>
                  <Label numberOfLines={2}>{h.title}</Label>
                  <Hint>{scheduleLabel(ruleOn(h, today))}</Hint>
                </View>
                <Button
                  label="Restore"
                  variant="soft"
                  onPress={() =>
                    change((d) => ({
                      ...d,
                      habits: d.habits.map((old) =>
                        old.id === h.id ? restoreHabit(old, today) : old,
                      ),
                    }))
                  }
                />
              </Row>
            </Card>
          </View>
        )
      }
    />
  );
}
