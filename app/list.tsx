import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from '@/components/icons';
import { useFlow } from '@/store';
import { uid, type List } from '@/domain/model';
import { back, Button, Confirm, Field, Header, Screen, Toggle } from '@/components/ui';
export default function ListEditor() {
  const { data, change } = useFlow();
  const { id, note } = useLocalSearchParams<{ id?: string; note?: string }>();
  const old = data.lists.find((l) => l.id === id);
  const type = old?.type ?? (note ? 'note' : 'list');
  const [title, setTitle] = useState(old?.title ?? '');
  const [text, setText] = useState(old?.text ?? '');
  const [pinned, pin] = useState(old?.pinned ?? false);
  function save() {
    const next: List = {
      id: old?.id ?? uid(),
      type,
      title: title.trim(),
      text,
      pinned,
      items: old?.items ?? [],
    };
    if (
      change((d) => ({
        ...d,
        lists: old
          ? d.lists.map((l) => (l.id === id ? { ...next, items: l.items } : l))
          : [...d.lists, next],
      }))
    )
      back();
  }
  return (
    <Screen
      top={<Header goBack title={(old ? 'Edit ' : 'New ') + type} />}
      footer={
        <Button
          label={(old ? 'Save ' : 'Create ') + type}
          disabled={!title.trim()}
          onPress={save}
        />
      }
    >
      <Field
        label="Title"
        placeholder={type === 'note' ? 'Thoughts for today' : 'Shopping'}
        value={title}
        onChangeText={setTitle}
        autoFocus={!old}
        maxLength={256}
      />
      {type === 'note' ? (
        <Field
          label="Note"
          multiline
          textAlignVertical="top"
          style={{ minHeight: 240 }}
          value={text}
          onChangeText={setText}
          placeholder="Write something…"
          maxLength={100000}
        />
      ) : (
        <Toggle
          label="Pin to Today"
          detail="Show open tasks when they’re due."
          value={pinned}
          onValueChange={pin}
        />
      )}
      {old && (
        <Button
          label={'Delete ' + type}
          variant="danger"
          icon={Trash2}
          onPress={() =>
            Confirm(
              'Delete ' + type + '?',
              'This removes its contents and reminders.',
              'Delete',
              () => {
                if (change((d) => ({ ...d, lists: d.lists.filter((l) => l.id !== id) })))
                  router.back();
              },
            )
          }
        />
      )}
    </Screen>
  );
}
