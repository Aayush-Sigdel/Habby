import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Check, ChevronRight, Minus, Play, Plus } from '@/components/icons';
import { useFlow } from '@/store';
import { done, ruleOn, scheduleLabel, scheduled, streak, weekCount } from '@/domain/habits';
import type { Habit } from '@/domain/model';
import { fmtTime } from '@/domain/dates';
import { glyph } from './habitIcons';
import { CountEditor } from './CountEditor';
import {
  Badge,
  Card,
  CheckButton,
  Hint,
  Label,
  Tap,
  Row,
  s,
  white,
  useTheme,
  ink,
  secondary,
} from './ui';

export const editHabit = (id: string) => router.push({ pathname: '/habit', params: { id } });
export const newHabit = () => router.push('/habit');

export function HabitRow({
  habit: h,
  day,
  manage = false,
  readOnly = false,
  children,
}: {
  habit: Habit;
  day: string;
  manage?: boolean;
  readOnly?: boolean;
  children?: React.ReactNode;
}) {
  const { data, today, log, start } = useFlow();
  const { action, tint, gap } = useTheme();
  const rule = ruleOn(h, day);
  const value = h.log[day] ?? 0;
  const complete = done(h, day);
  const count = h.kind === 'counter';
  const timer = h.kind === 'timer';
  const locked = readOnly || day > today || (count && !manage && !scheduled(h, day));
  const editTotal = count && !manage && !locked;
  const session = data.session;
  const active = session?.habitId === h.id && session.phase === 'focus' && session.day === day;
  const run = () => {
    if (active) {
      router.navigate('/(main)/focus');
      return;
    }
    const routine = data.routines.find((r) => r.id === h.routineId);
    start(
      {
        id: h.id,
        name: h.title,
        focus: Math.max(1, rule.target - value),
        break: routine?.break ?? 0,
      },
      h.id,
    );
  };
  const { detail, status } = useMemo(() => {
    const weekly = rule.weekly ? weekCount(h, day) + '/' + rule.weekly + ' this week' : '';
    const reminder = h.reminder === undefined ? '' : fmtTime(h.reminder);
    const unit = count ? h.unit : 'min';
    if (!manage) {
      const check =
        weekly || reminder || (rule.days.length === 7 ? 'Daily check-in' : scheduleLabel(rule));
      return {
        detail:
          timer && active
            ? 'In session'
            : timer || count
              ? value + ' / ' + rule.target + ' ' + unit
              : check,
        status: timer || count ? weekly : '',
      };
    }
    const length = streak(h, day);
    const streakLabel = length ? length + (rule.weekly ? '-week' : '-day') + ' streak' : '';
    const progress =
      weekly ||
      (!scheduled(h, day)
        ? 'Rest day'
        : value > 0 && !complete
          ? value + ' of ' + rule.target + ' today'
          : '');
    const goal = timer || count ? rule.target + ' ' + unit : '';
    return {
      detail: [scheduleLabel(rule), goal, reminder].filter(Boolean).join(' · '),
      status: [progress, streakLabel].filter(Boolean).join(' · ') || 'Ready for today',
    };
  }, [h, day, rule, manage, active, count, timer, value, complete]);

  const toggle = () => log(h, day, complete ? 0 : rule.target);
  const checked = complete && !manage;
  return (
    <Card
      style={{
        gap: editTotal ? 0 : 10,
        paddingVertical: editTotal ? (gap < 16 ? 4 : 7) : Math.max(10, gap - 3),
        paddingLeft: Math.min(12, gap),
        paddingRight: 8,
      }}
    >
      <Row gap={6}>
        <Tap
          accessibilityLabel={'Edit ' + h.title}
          accessibilityHint={[detail, status].filter(Boolean).join(', ')}
          style={[s.row, s.flex, { justifyContent: 'flex-start', gap: 8 }]}
          onPress={() => editHabit(h.id)}
        >
          <Badge icon={glyph[h.icon]} tone={h.tone} size={manage ? 44 : 40} />
          <View style={[s.flex, { gap: 2 }]}>
            <Label
              size={17}
              weight="heavy"
              numberOfLines={2}
              color={checked ? secondary : ink}
              style={checked ? { textDecorationLine: 'line-through' } : undefined}
            >
              {h.title}
            </Label>
            {!editTotal && <Hint numberOfLines={manage ? undefined : 3}>{detail}</Hint>}
            {!!status && (
              <Label size={13} color={action} weight="heavy">
                {status}
              </Label>
            )}
          </View>
        </Tap>
        {manage ? (
          <Tap
            style={[s.center, { width: 48 }]}
            accessibilityLabel={'Manage ' + h.title}
            onPress={() => editHabit(h.id)}
          >
            <ChevronRight color={secondary} size={21} />
          </Tap>
        ) : locked ? (
          <Label size={14} color={secondary}>
            {complete ? 'Done' : 'Planned'}
          </Label>
        ) : count ? (
          <Row gap={0}>
            <Tap
              accessibilityLabel={'Decrease ' + h.title}
              onPress={() => log(h, day, (v) => v - 1)}
              disabled={!value}
              style={[s.center, { width: 48 }]}
            >
              <Minus color={secondary} size={20} />
            </Tap>
            <Tap
              accessibilityLabel={complete ? h.title + ' target reached' : 'Increase ' + h.title}
              onPress={() => log(h, day, (v) => v + 1)}
              disabled={complete}
              style={[s.center, { width: 48 }]}
            >
              <View
                style={[
                  s.center,
                  {
                    width: 36,
                    height: 36,
                    borderRadius: 20,
                    backgroundColor: complete ? action : tint,
                  },
                ]}
              >
                {complete ? <Check color={white} size={21} /> : <Plus color={action} size={21} />}
              </View>
            </Tap>
          </Row>
        ) : timer && !complete && today === day ? (
          <Tap
            accessibilityLabel={'Start ' + h.title}
            style={[s.center, { width: 48 }]}
            onPress={run}
          >
            <View
              style={[
                s.center,
                { width: 38, height: 38, borderRadius: 20, backgroundColor: action },
              ]}
            >
              <Play color={white} fill={white} size={16} />
            </View>
          </Tap>
        ) : (
          <CheckButton
            label={(complete ? 'Undo ' : 'Complete ') + h.title}
            checked={complete}
            onPress={toggle}
          />
        )}
      </Row>
      {count && !manage && (
        <Row gap={12}>
          {editTotal && (
            <CountEditor key={day} habit={h} day={day} value={value} target={rule.target} />
          )}
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={h.title}
            aria-valuemin={0}
            aria-valuemax={rule.target}
            aria-valuenow={Math.min(value, rule.target)}
            style={{
              height: 5,
              borderRadius: 4,
              backgroundColor: '#EAF0EF',
              flex: 1,
              marginLeft: editTotal ? 0 : 48,
              marginRight: 8,
            }}
          >
            <View
              style={{
                height: 5,
                borderRadius: 4,
                backgroundColor: action,
                width: (Math.min(value / rule.target, 1) * 100 + '%') as `${number}%`,
              }}
            />
          </View>
        </Row>
      )}
      {children}
    </Card>
  );
}
