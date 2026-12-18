import { useState } from 'react';
import { saveTask } from '@/domain/edits';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CalendarPlus, Trash2 } from '@/components/icons';
import { useFlow } from '@/store';
import { uid, type Task } from '@/domain/model';
import { atTime, nextReminderDay } from '@/domain/dates';
import { askForAlerts } from '@/services/alerts';
import { calendarDraft } from '@/services/device';
import {
  back,
  Button,
  Card,
  Chip,
  Confirm,
  Field,
  Header,
  Hint,
  Label,
  Screen,
  s,
  Toggle,
} from '@/components/ui';
import { DateField, TimeField } from '@/components/DateField';
export default function TaskEditor() {
  const { list, id } = useLocalSearchParams<{ list?: string; id?: string }>();
  const { data, change, today, notify } = useFlow();
  const lists = data.lists.filter((l) => l.type === 'list');
  const old = lists.find((l) => l.id === list)?.items.find((t) => t.id === id);
  const [parent, select] = useState(lists.find((l) => l.id === list)?.id ?? lists[0]?.id);
  const [title, setTitle] = useState(old?.title ?? '');
  const [date, due] = useState(old?.date);
  const [daily, setDaily] = useState(!!old?.daily);
  const [time, remind] = useState(() => {
    const day = old?.date ?? old?.remindOn;
    if (
      old?.reminder !== undefined &&
      day &&
      (old.daily || atTime(day, old.reminder).getTime() > Date.now())
    )
      return old.reminder;
    return undefined;
  });
  const [busy, setBusy] = useState(false);
  const expired =
    !daily && !!date && time !== undefined && atTime(date, time).getTime() <= Date.now();
  async function submit() {
    if (busy || !title.trim() || expired) return;
    setBusy(true);
    const reminder = time !== undefined && (await askForAlerts()) ? time : undefined;
    // Editing an undated task must not rearm a one-off alert that fired while the editor was open.
    const originalDay =
      daily === !!old?.daily && !old?.date && old?.reminder === reminder
        ? old?.remindOn
        : undefined;
    const task: Task = {
      id: old?.id ?? uid(),
      title: title.trim(),
      done: old?.done ?? false,
      date,
      reminder,
      daily: daily && reminder !== undefined ? true : undefined,
      remindOn:
        reminder === undefined
          ? undefined
          : (date ?? originalDay ?? nextReminderDay(reminder, Date.now())),
    };
    const ok = change((d) => saveTask(d, task, parent, old ? list : undefined));
    setBusy(false);
    if (ok) {
      if (time !== undefined && reminder === undefined) notify('Task saved without a reminder');
      back();
    }
  }
  return (
    <Screen
      top={<Header title={old ? 'Edit task' : 'New task'} goBack />}
      footer={
        <Button
          label={old ? 'Save changes' : 'Add task'}
          disabled={!title.trim() || expired || busy}
          onPress={submit}
        />
      }
    >
      <Field
        label="Task"
        placeholder="What needs doing?"
        value={title}
        onChangeText={setTitle}
        autoFocus={!old}
        maxLength={256}
      />
      {lists.length ? (
        <>
          <Label weight="heavy">List</Label>
          <View style={s.wrap}>
            {lists.map((l) => (
              <Chip
                label={l.title}
                key={l.id}
                selected={l.id === parent}
                onPress={() => select(l.id)}
              />
            ))}
          </View>
        </>
      ) : (
        <Hint>We’ll create an Inbox for your first task.</Hint>
      )}
      <Card>
        <Toggle label="Due date" value={!!date} onValueChange={(v) => due(v ? today : undefined)} />
        {date && <DateField date={date} onChange={due} />}
        <Toggle
          label="Reminder"
          value={time !== undefined}
          onValueChange={(v) => remind(v ? 540 : undefined)}
          detail={
            !date && !(daily && time !== undefined)
              ? 'Remind me once at the next occurrence of this time.'
              : undefined
          }
        />
        {time !== undefined && <TimeField minutes={time} onChange={remind} />}
        {time !== undefined && (
          <Toggle
            label="Repeat daily"
            value={daily}
            onValueChange={setDaily}
            detail={
              date
                ? 'Every day from the due date until you finish this task.'
                : 'Every day until you finish this task.'
            }
          />
        )}
        {expired && <Hint>Choose a future time or turn the reminder off.</Hint>}
      </Card>
      <Button
        label="Create a calendar event"
        variant="plain"
        icon={CalendarPlus}
        disabled={!title.trim()}
        onPress={() => calendarDraft(title, { date, minutes: time })}
      />
      {old && (
        <Button
          icon={Trash2}
          label="Delete task"
          variant="danger"
          onPress={() =>
            Confirm('Delete task?', old.title, 'Delete', () => {
              if (
                change((d) => ({
                  ...d,
                  lists: d.lists.map((l) =>
                    l.id === list ? { ...l, items: l.items.filter((t) => t.id !== id) } : l,
                  ),
                }))
              )
                back();
            })
          }
        />
      )}
    </Screen>
  );
}
