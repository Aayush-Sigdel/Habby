import { memo, useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Pencil, Pin, PinOff, Plus, NotebookPen, ListPlus, CheckCheck } from '@/components/icons';
import { useFlow } from '@/store';
import { clearCompleted } from '@/domain/clearCompleted';
import type { Data, List, Task } from '@/domain/model';
import { formatDay, fmtTime } from '@/domain/dates';
import { ListScreen } from '@/components/ListScreen';
import { Sprout } from '@/components/Sprout';
import {
  Add,
  Button,
  Card,
  CheckButton,
  Confirm,
  Header,
  Hint,
  Label,
  Row,
  s,
  Tap,
  useTheme,
  danger,
  secondary,
} from '@/components/ui';

function updateList(id: string, update: (list: List) => List) {
  return (data: Data) => ({
    ...data,
    lists: data.lists.map((list) => (list.id === id ? update(list) : list)),
  });
}

const TaskDate = memo(function TaskDate({ task, today }: { task: Task; today: string }) {
  const overdue = !task.done && task.date && task.date < today;
  const day = task.date ?? (task.daily ? undefined : task.remindOn);
  const label = day === today ? 'Today' : day ? formatDay(day) : '';
  const time = task.reminder === undefined ? '' : fmtTime(task.reminder);
  return (
    <Label size={13} color={overdue ? danger : secondary}>
      {[overdue && 'Overdue', label, task.daily && 'Daily', time].filter(Boolean).join(' · ')}
    </Label>
  );
});

export default function Tasks() {
  const { data, change, today, notify } = useFlow();
  const { action } = useTheme();
  const groups = useMemo(
    () =>
      data.lists.map((list) => {
        const pending: Task[] = [];
        const completed: Task[] = [];
        for (const task of list.items) (task.done ? completed : pending).push(task);
        return { list, items: pending.concat(completed), completed: completed.length };
      }),
    [data.lists],
  );
  const rows = useMemo(() => {
    type Line = {
      id: string;
      group: (typeof groups)[number];
      part: 'title' | 'task' | 'actions';
      task?: Task;
    };
    const lines: Line[] = [];
    for (const group of groups) {
      const { list, items } = group;
      lines.push({ id: 'list:' + list.id, group, part: 'title' });
      if (list.type === 'note') continue;
      for (const task of items) lines.push({ id: 'task:' + task.id, group, part: 'task', task });
      lines.push({ id: 'actions:' + list.id, group, part: 'actions' });
    }
    return lines;
  }, [groups]);
  const total = groups.reduce((n, g) => n + g.items.length - g.completed, 0);
  const open = (list?: string, id?: string) =>
    router.push({ pathname: '/task', params: { ...(list && { list }), ...(id && { id }) } });
  const edit = (id: string) => router.push({ pathname: '/list', params: { id } });
  function toggle(listId: string, task: Task) {
    const setDone = (done: boolean) =>
      updateList(listId, (list) => ({
        ...list,
        items: list.items.map((item) => (item.id === task.id ? { ...item, done } : item)),
      }));
    if (change(setDone(!task.done)))
      notify(task.done ? 'Task reopened' : 'Task complete', setDone(task.done));
  }
  return (
    <ListScreen
      tab
      gap={0}
      items={rows}
      header={
        <View style={{ gap: 18 }}>
          <Header
            title="Tasks"
            subtitle={total + ' open'}
            actions={<Add onPress={() => open()} label="Add task" />}
          />
          <Row>
            <Button
              style={[s.flex, { paddingHorizontal: 8 }]}
              label="New list"
              variant="soft"
              icon={ListPlus}
              onPress={() => router.push('/list')}
            />
            <Button
              style={[s.flex, { paddingHorizontal: 8 }]}
              label="New note"
              variant="soft"
              icon={NotebookPen}
              onPress={() => router.push('/list?note=yes')}
            />
          </Row>
          {!data.lists.length && (
            <Card style={{ alignItems: 'center', paddingVertical: 32 }}>
              <Sprout size={120} mood="calm" />
              <Label weight="black" size={22}>
                Clear some headspace
              </Label>
              <Hint style={{ textAlign: 'center' }}>
                Capture one-off tasks here. Keep repeating routines in Habits.
              </Hint>
              <Button icon={Plus} label="Add your first task" onPress={() => open()} />
            </Card>
          )}
        </View>
      }
      render={({ group: { list: l, items, completed }, part, task: t }) => {
        const first = part === 'title';
        const last = part === 'actions' || l.type === 'note';
        return (
          <Card
            style={[
              { gap: 4 },
              first
                ? { marginTop: 18 }
                : {
                    borderTopWidth: 0,
                    borderTopLeftRadius: 0,
                    borderTopRightRadius: 0,
                    paddingTop: 2,
                  },
              !last && {
                borderBottomWidth: 0,
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                paddingBottom: 2,
              },
            ]}
          >
            {first && (
              <Row gap={6}>
                <Label
                  style={s.flex}
                  accessibilityRole="header"
                  weight="black"
                  size={21}
                  numberOfLines={2}
                >
                  {l.title}
                </Label>
                <Row gap={0}>
                  {l.type === 'list' && (
                    <Tap
                      style={[s.center, { width: 48 }]}
                      accessibilityLabel={(l.pinned ? 'Unpin ' : 'Pin ') + l.title}
                      onPress={() => {
                        if (change(updateList(l.id, (item) => ({ ...item, pinned: !item.pinned }))))
                          notify(l.pinned ? 'Unpinned from Today' : 'Pinned to Today');
                      }}
                    >
                      {l.pinned ? (
                        <PinOff size={20} color={action} />
                      ) : (
                        <Pin size={20} color={secondary} />
                      )}
                    </Tap>
                  )}
                  <Tap
                    style={[s.center, { width: 48 }]}
                    onPress={() => edit(l.id)}
                    accessibilityLabel={'Edit ' + l.title}
                  >
                    <Pencil size={19} color={secondary} />
                  </Tap>
                </Row>
              </Row>
            )}
            {l.type === 'note' ? (
              <Tap onPress={() => edit(l.id)}>
                <Label weight="text" color={secondary} numberOfLines={10}>
                  {l.text || 'Write a note…'}
                </Label>
              </Tap>
            ) : (
              <>
                {first && (l.pinned || completed > 0) && (
                  <Row between style={{ flexWrap: 'wrap' }}>
                    {l.pinned && (
                      <Label size={13} color={action}>
                        Pinned to Today
                      </Label>
                    )}
                    {completed > 0 && (
                      <Label size={13} color={secondary}>
                        {completed === items.length
                          ? 'All done'
                          : completed + ' of ' + items.length + ' done'}
                      </Label>
                    )}
                  </Row>
                )}
                {t && (
                  <Row key={t.id} gap={6}>
                    <CheckButton
                      checked={t.done}
                      label={(t.done ? 'Reopen ' : 'Complete ') + t.title}
                      onPress={() => toggle(l.id, t)}
                    />
                    <Tap style={[s.flex, { paddingVertical: 8 }]} onPress={() => open(l.id, t.id)}>
                      <Label
                        numberOfLines={3}
                        style={
                          t.done
                            ? { color: secondary, textDecorationLine: 'line-through' }
                            : undefined
                        }
                      >
                        {t.title}
                      </Label>
                      {(t.date || t.reminder !== undefined) && <TaskDate task={t} today={today} />}
                    </Tap>
                  </Row>
                )}
                {last && (
                  <>
                    <View style={s.line} />
                    <Row between style={{ flexWrap: 'wrap' }}>
                      <Tap onPress={() => open(l.id)}>
                        <Row gap={5}>
                          <Plus color={action} size={18} />
                          <Label color={action}>Add task</Label>
                        </Row>
                      </Tap>
                      {completed > 0 && (
                        <Tap
                          accessibilityLabel={
                            'Clear ' +
                            completed +
                            ' completed ' +
                            (completed === 1 ? 'task' : 'tasks') +
                            ' from ' +
                            l.title
                          }
                          onPress={() => {
                            const clear = clearCompleted(l);
                            Confirm(
                              'Clear completed tasks?',
                              completed +
                                (completed === 1 ? ' completed task' : ' completed tasks') +
                                ' will be deleted from “' +
                                l.title +
                                '”.',
                              'Clear',
                              () => change(clear),
                            );
                          }}
                        >
                          <Row gap={5}>
                            <CheckCheck color={secondary} size={17} />
                            <Hint>Clear done</Hint>
                          </Row>
                        </Tap>
                      )}
                    </Row>
                  </>
                )}
              </>
            )}
          </Card>
        );
      }}
    />
  );
}
