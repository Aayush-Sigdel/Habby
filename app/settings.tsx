import { useCallback, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import {
  CircleQuestionMark,
  Download,
  FileText,
  House,
  Image,
  Mail,
  RotateCcw,
  ShieldCheck,
  Timer,
  Trash2,
  Upload,
} from '@/components/icons';
import { useFlow } from '@/store';
import { accents, initialData, type Data } from '@/domain/model';
import { askForAlerts, resetAlerts, refreshAlerts } from '@/services/alerts';
import { writeBackup, readBackup, clearPhotos } from '@/services/device';
import { useShop } from '@/services/purchases';
import { configured } from '@/services/play';
import { hasCountdown, showCountdown } from '@/services/countdown';
import { clearWidget, publishWidget, requestWidget, widgetsAvailable } from '@/services/widgets';
import { dateKey } from '@/domain/dates';
import {
  Button,
  Card,
  Chip,
  Confirm,
  Header,
  Hint,
  LinkRow,
  Screen,
  s,
  Title,
  Toggle,
  palettes,
} from '@/components/ui';
import { activeScene } from '@/domain/catalog';
export default function Settings() {
  const { data, configure, change, hideNotice, notify, snapshot } = useFlow();
  const prefs = data.prefs;
  const shop = useShop();
  const [busy, setBusy] = useState(false);
  const operation = useRef(0);
  useFocusEffect(
    useCallback(() => {
      setBusy(false);
      return () => {
        operation.current++;
      };
    }, []),
  );
  async function whileBusy<T>(mine: number, work: () => Promise<T>) {
    setBusy(true);
    try {
      return await work();
    } finally {
      if (mine === operation.current) setBusy(false);
    }
  }
  // The dialog and Android permission prompt can outlive this snapshot.
  // Check inside the synchronous store change, even before React rerenders.
  function replace(next: Data) {
    let stale = false;
    const saved = change((latest) => {
      stale = latest !== data;
      return stale ? latest : next;
    });
    if (stale) Alert.alert('Data changed', 'Review your latest entries and try again.');
    return saved;
  }
  async function restore() {
    if (data.session) return;
    const mine = ++operation.current;
    const result = await whileBusy(mine, readBackup);
    if (mine !== operation.current || !result) return;
    Confirm(
      'Replace your entries?',
      result.habits.length +
        ' habits and ' +
        result.lists.length +
        ' lists or notes will replace your local data. Photos and purchases stay here.',
      'Restore',
      async () => {
        if (mine !== operation.current) return;
        const wants =
          result.prefs.notifyTimer ||
          result.habits.some((h) => h.reminder !== undefined) ||
          result.lists.some((l) => l.items.some((t) => t.reminder !== undefined));
        const timerPrefs = result.prefs.notifyTimer ? result.prefs : undefined;
        const allowed = wants && (await whileBusy(mine, () => askForAlerts(timerPrefs)));
        if (mine !== operation.current) return;
        const restored = {
          ...result,
          photos: data.photos,
          prefs: {
            ...result.prefs,
            onboarded: true,
            notifyTimer: allowed && result.prefs.notifyTimer,
          },
        };
        if (!replace(restored)) return;
        // Keep the existing alarms if the database write failed. Queue all new
        // reminders behind cleanup so they cannot be removed by a late reset.
        const cleanup = resetAlerts();
        refreshAlerts(restored);
        router.dismissTo('/(main)/home');
        notify('Backup restored');
        await cleanup.catch(() =>
          Alert.alert(
            'Check reminders',
            'Your backup was restored. Reopen Flow to retry reminder setup.',
          ),
        );
      },
    );
  }
  function erase() {
    const mine = ++operation.current;
    setBusy(false);
    Confirm(
      'Clear Flow data?',
      'Habits, notes, lists, photos, progress, reminders and the active timer will be removed from this device. Saved backup files and Play purchases remain.',
      'Clear data',
      async () => {
        if (mine !== operation.current) return;
        if (snapshot() !== data) {
          Alert.alert('Data changed', 'Review your latest entries and try again.');
          return;
        }
        setBusy(true);
        // The launcher can outlive Flow, including across a reboot. Clear
        // its reversible cache before committing the database reset. If the
        // dialog goes stale or saving fails, put the latest counts back.
        let retryWidget = false;
        if (widgetsAvailable) {
          try {
            await clearWidget();
          } catch {
            retryWidget = true;
          }
        }
        if (mine !== operation.current || !replace(initialData())) {
          if (widgetsAvailable) void publishWidget(snapshot(), dateKey()).catch(() => {});
          if (mine === operation.current) setBusy(false);
          return;
        }
        hideNotice();
        const cleanup = await Promise.allSettled([
          clearPhotos(),
          resetAlerts(),
          showCountdown(null, false),
          ...(retryWidget ? [clearWidget()] : []),
        ]);
        if (cleanup.some((result) => result.status === 'rejected')) {
          Alert.alert(
            'Cleanup incomplete',
            'Check your app storage and scheduled alerts in Android settings.',
          );
        }
        if (mine !== operation.current) return;
        setBusy(false);
        router.dismissAll();
        router.replace('/(onboarding)/welcome');
      },
    );
  }
  return (
    <Screen top={<Header goBack title="Settings" />}>
      <Title>Appearance</Title>
      <Card>
        <View style={s.wrap}>
          {accents.map((a) => (
            <Chip
              key={a}
              selected={prefs.accent === a}
              label={a}
              style={{ borderColor: palettes[a][0] }}
              onPress={() => configure({ accent: a })}
            />
          ))}
        </View>
        {widgetsAvailable && (
          <LinkRow
            icon={House}
            label="Add home widget"
            detail="See your daily total and timer status. Names stay private."
            onPress={async () => {
              if (!(await requestWidget()))
                Alert.alert(
                  'Add Flow to your home screen',
                  'Touch and hold an empty space on your Android home screen. Choose Widgets, then find Flow.',
                );
            }}
          />
        )}
        <Toggle
          label="Compact spacing"
          value={prefs.compact}
          onValueChange={(compact) => configure({ compact })}
        />
        <Toggle
          label="Rounded corners"
          value={prefs.rounded}
          onValueChange={(rounded) => configure({ rounded })}
        />
        <Toggle
          label="Animations"
          detail="Follows Android’s reduced motion setting."
          value={prefs.motion}
          onValueChange={(motion) => configure({ motion })}
        />
      </Card>
      <Title>Focus & feedback</Title>
      <Card style={{ gap: 4 }}>
        <LinkRow
          icon={Timer}
          label="Routines"
          detail="Edit focus and break lengths"
          onPress={() => router.push('/routines')}
        />
        <LinkRow
          icon={Image}
          tone="lilac"
          label="Backgrounds"
          detail={activeScene(data, shop.owned).title}
          onPress={() => router.push('/background')}
        />
        <Toggle
          label="Timer alerts"
          detail={
            hasCountdown
              ? 'See a silent countdown and get an alert when time is up.'
              : 'Get a notification when away from Flow.'
          }
          value={prefs.notifyTimer}
          onValueChange={async (enabled) => {
            const mine = operation.current;
            const notifyTimer = enabled && (await askForAlerts(prefs));
            if (mine === operation.current) configure({ notifyTimer });
          }}
        />
        <Toggle
          label="Keep screen on"
          detail="Only while the timer is running and Focus is visible."
          value={prefs.keepAwake}
          onValueChange={(keepAwake) => configure({ keepAwake })}
        />
        <Toggle
          label="Completion sound"
          value={prefs.sound}
          onValueChange={(sound) => configure({ sound })}
        />
        <Toggle
          label="Haptic feedback"
          value={prefs.vibrate}
          onValueChange={(vibrate) => configure({ vibrate })}
        />
        <Toggle
          label="Start breaks automatically"
          value={prefs.autoBreak}
          onValueChange={(autoBreak) => configure({ autoBreak })}
        />
      </Card>
      <Title>Your data</Title>
      <Card>
        <Hint>
          Entries live on this device. Back up before switching phones or uninstalling Flow. Backup
          files contain readable text and exclude photos, purchases and active timers.
        </Hint>
        <Button
          variant="soft"
          disabled={busy}
          icon={Download}
          label="Save backup"
          onPress={() => whileBusy(++operation.current, () => writeBackup(data))}
        />
        <Button
          variant="plain"
          disabled={busy || !!data.session}
          icon={Upload}
          label="Restore backup"
          onPress={restore}
        />
        {data.session && <Hint>Finish the current session before restoring.</Hint>}
      </Card>
      <Title>Help & information</Title>
      <Card style={{ gap: 0 }}>
        <LinkRow
          label="Help"
          icon={CircleQuestionMark}
          tone="blue"
          onPress={() => router.push('/help')}
        />
        <LinkRow label="Contact" icon={Mail} tone="mint" onPress={() => router.push('/contact')} />
        <LinkRow
          label="Privacy policy"
          icon={ShieldCheck}
          tone="lilac"
          onPress={() => router.push('/privacy')}
        />
        <LinkRow
          label="Open source"
          icon={FileText}
          tone="blue"
          onPress={() => router.push('/credits')}
        />
        <LinkRow
          label="Terms of use"
          icon={FileText}
          tone="peach"
          onPress={() => router.push('/terms')}
        />
      </Card>
      {configured && (
        <Button
          icon={RotateCcw}
          onPress={shop.restore}
          disabled={shop.busy}
          label="Restore purchases"
          variant="plain"
        />
      )}
      <Button
        icon={Trash2}
        label="Clear local data"
        disabled={busy}
        variant="danger"
        onPress={erase}
      />
      <Hint style={{ textAlign: 'center' }}>Flow for Android · 1.0.0</Hint>
    </Screen>
  );
}
