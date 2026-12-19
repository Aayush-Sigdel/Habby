import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert, AppState, AccessibilityInfo, Platform } from 'react-native';
import { router, usePathname } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { dateKey, duration, formatDay } from './domain/dates';
import { record, done } from './domain/habits';
import { endSession } from './domain/edits';
import { reconcile, launch, pauseOrResume } from './domain/timer';
import { type Data, type Prefs, type Routine, type Habit, type Session } from './domain/model';
import { fromAction } from './domain/reminders';
import { load, save } from './services/storage';
import { publishWidget } from './services/widgets';
import { showCountdown } from './services/countdown';
import { listen, refreshAlerts } from './services/alerts';

// Only an audible foreground completion needs a media session. Loading
// the player on the first render also starts ExoPlayer for habit-only users.
function playChime() {
  try {
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    const player = createAudioPlayer(require('../assets/sounds/beep.wav'));
    // The bundled recording lasts one second. Allow for decoder startup,
    // then free the player even if playback ended with a device error.
    setTimeout(() => {
      try {
        player.remove();
      } catch {
        // The native runtime may already have released the player.
      }
    }, 5000);
    player.play();
  } catch {
    // A muted or unavailable audio device must never interrupt settlement.
  }
}

type Change = (d: Data) => Data;
type Notice = { title: string; undo?: Change; focusId?: string };
const alertTabs = { timer: 'focus', task: 'tasks', habit: 'home' } as const;
type Store = {
  data: Data;
  alertTab?: (typeof alertTabs)[keyof typeof alertTabs];
  today: string;
  snapshot: () => Data;
  change: (recipe: Change) => boolean;
  configure: (patch: Partial<Prefs>) => void;
  notify: (msg: string, undo?: Change) => void;
  log: (habit: Habit, day: string, value: number | ((previous: number) => number)) => void;
  start: (routine: Routine, habitId?: string) => void;
  control: (action: 'toggle' | 'end', expected: Session) => void;
  motion: boolean;
  celebrate: number;
  notice: Notice | null;
  hideNotice: () => void;
};
const Flow = createContext<Store | null>(null);
export function useFlow() {
  const value = useContext(Flow);
  if (!value) throw new Error('Missing FlowProvider');
  return value;
}
export function initialLoad() {
  const value = load();
  const restored = reconcile(value, Date.now());
  if (restored !== value) save(restored, value);
  return restored;
}
export function FlowProvider({ initial, children }: { initial: Data; children: React.ReactNode }) {
  const [data, setData] = useState(initial);
  const ref = useRef(initial);
  const snapshot = useCallback(() => ref.current, []);
  const [today, setDay] = useState(() => dateKey());
  const [celebrate, cheer] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(true);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (live) setReducedMotion(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const motion = data.prefs.motion && !reducedMotion && active;
  const [notice, setNotice] = useState<Notice | null>(null);
  const notify = useCallback((title: string, undo?: Change, focusId?: string) => {
    setNotice({ title, undo, focusId });
    AccessibilityInfo.announceForAccessibility(undo ? title + '. Undo available.' : title);
  }, []);
  const hideNotice = useCallback(() => setNotice(null), []);
  useEffect(() => {
    if (!notice) return;
    const minimum = notice.undo ? 6000 : 3500;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = (duration: number) => {
      if (!live) return;
      timer = setTimeout(
        () => setNotice((current) => (current === notice ? null : current)),
        Math.max(minimum, duration),
      );
    };
    if (Platform.OS === 'android') {
      void AccessibilityInfo.getRecommendedTimeoutMillis(minimum).then(schedule, () =>
        schedule(minimum),
      );
    } else schedule(minimum);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [notice]);

  // Commit before announcing success. Functional edits share the latest snapshot even on rapid taps.
  const change = useCallback((recipe: Change, retry?: () => void) => {
    const prev = ref.current;
    const next = recipe(prev);
    if (next === prev) return false;
    try {
      save(next, prev);
    } catch (error) {
      if (__DEV__)
        console.warn('Local save failed', error instanceof Error ? error.name : 'Storage error');
      Alert.alert(
        'Change not saved',
        'Your last saved entries are safe. Try again, or check device storage if the problem continues.',
        retry
          ? [
              { text: 'Later', style: 'cancel' },
              { text: 'Try again', onPress: retry },
            ]
          : undefined,
      );
      return false;
    }
    ref.current = next;
    setData(next);
    return true;
  }, []);
  const configure = useCallback(
    (patch: Partial<Prefs>) => {
      change((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }));
    },
    [change],
  );
  const log = useCallback(
    (habit: Habit, day: string, value: number | ((previous: number) => number)) => {
      const before = ref.current.habits.find((h) => h.id === habit.id);
      if (!before || !change((d) => record(d, habit.id, day, value))) return;
      const after = ref.current.habits.find((h) => h.id === habit.id)!;
      const success = done(after, day) && !done(before, day);
      if (success) cheer((n) => n + 1);
      if (ref.current.prefs.vibrate) void Haptics.selectionAsync().catch(() => {});
      if (success || habit.kind !== 'counter') {
        notify(success ? 'Habit complete' : 'Check-in removed', (d) =>
          record(d, habit.id, day, before.log[day] ?? 0),
        );
      } else hideNotice();
    },
    [change, notify, hideNotice],
  );
  const start = useCallback(
    (routine: Routine, habitId?: string) => {
      if (ref.current.session) {
        notify(
          ref.current.session.phase === 'break'
            ? 'Finish or skip this break first.'
            : 'Finish or end this session first.',
        );
        router.navigate('/(main)/focus');
        return;
      }
      if (change((d) => ({ ...d, session: launch(routine, Date.now(), habitId) })))
        router.navigate('/(main)/focus');
    },
    [change, notify],
  );

  const settle = useCallback(
    (action: 'tick' | 'toggle' | 'end' = 'tick', expected?: Session): void => {
      const before = ref.current;
      const { session } = before;
      if (
        !session ||
        (expected &&
          (expected.id !== session.id ||
            expected.phase !== session.phase ||
            expected.deadline !== session.deadline))
      )
        return;
      const now = Date.now();
      const due = session.deadline !== null && now >= session.deadline;
      if (
        !change(
          (d) =>
            action === 'end'
              ? endSession(d, session, now)
              : action === 'toggle'
                ? pauseOrResume(d, now)
                : reconcile(d, now),
          due ? () => settle('tick', session) : undefined,
        ) ||
        !due
      )
        return;
      if (session.phase === 'focus') {
        const total = ref.current.focus[session.day] ?? 0;
        const earned = total - (before.focus[session.day] ?? 0);
        if (earned <= 0) return;
        cheer((n) => n + 1);
        const when = session.day === dateKey() ? 'today' : 'on ' + formatDay(session.day);
        notify(
          duration(earned) + ' saved · ' + duration(total) + ' ' + when,
          undefined,
          session.id,
        );
      } else notify('Break complete');
      if (
        AppState.currentState === 'active' &&
        session.deadline &&
        Date.now() - session.deadline < 5000
      ) {
        if (ref.current.prefs.vibrate)
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        if (ref.current.prefs.sound) playChime();
      }
    },
    [change, notify],
  );
  useEffect(() => {
    const end = data.session?.deadline;
    if (!end) return;
    // Wake only on the transition. The visible clock maintains its own tick.
    let handle: ReturnType<typeof setTimeout>;
    function tick() {
      if (!end) return;
      if (Date.now() >= end) settle();
      else handle = setTimeout(tick, Math.min(60000, end - Date.now()));
    }
    tick();
    return () => clearTimeout(handle);
  }, [data.session, settle]);
  useEffect(() => {
    const refresh = () => {
      settle();
      const day = dateKey();
      setDay(day);
      refreshAlerts(ref.current);
      void publishWidget(ref.current, day).catch(() => {});
    };
    const active = AppState.addEventListener('change', (s) => {
      setActive(s === 'active');
      if (s === 'active') refresh();
    });
    return () => active.remove();
  }, [settle]);
  useEffect(() => {
    if (!active) return;
    // Local midnight can be shorter or longer than 24 hours. A periodic
    // fallback also catches a system clock change while the app stays open.
    let timer: ReturnType<typeof setTimeout>;
    const nextDay = () => {
      const now = new Date();
      setDay(dateKey(now));
      const midnight = new Date(now.getTime());
      midnight.setHours(24, 0, 0, 50);
      timer = setTimeout(
        nextDay,
        Math.max(50, Math.min(15 * 60000, midnight.getTime() - now.getTime())),
      );
    };
    nextDay();
    return () => clearTimeout(timer);
  }, [active]);
  useEffect(() => {
    void publishWidget(ref.current, today).catch(() => {});
  }, [today, data.habits, data.session, data.prefs.onboarded]);
  useEffect(() => {
    // The Android system draws the live clock once per phase. Completion
    // notifications are scheduled independently so a missing card is safe.
    void showCountdown(ref.current.session, data.prefs.notifyTimer).catch(() => {});
  }, [data.session?.deadline, data.session?.phase, data.prefs.notifyTimer]);
  useEffect(() => {
    refreshAlerts(ref.current);
  }, [
    data.habits,
    data.lists,
    data.session,
    data.prefs.notifyTimer,
    data.prefs.sound,
    data.prefs.vibrate,
    data.prefs.autoBreak,
    today,
  ]);
  const path = usePathname();
  const [openedFromLink] = useState(path !== '/');
  const [alertTab, setAlertTab] = useState<Store['alertTab']>();
  useEffect(
    () =>
      listen((r, mark, cached) => {
        if (mark) {
          if (change((d) => fromAction(d, r))) notify('Marked done');
          return;
        }
        // An explicit launch URL (including the widget) owns its destination.
        if (cached && openedFromLink) return;
        if (ref.current.prefs.onboarded) setAlertTab(alertTabs[r.kind]);
      }),
    [change, notify, openedFromLink],
  );
  useEffect(() => {
    // Only Entry replaces '/'. A tap arriving after its redirect was queued
    // can still select the right tab once the replacement has committed.
    if (!alertTab || path === '/') return;
    setAlertTab(undefined);
    if (data.prefs.onboarded && path !== '/' + alertTab) router.navigate(`/(main)/${alertTab}`);
  }, [alertTab, path, data.prefs.onboarded]);
  const store = useMemo(
    () => ({
      data,
      alertTab,
      today,
      snapshot,
      change,
      configure,
      notify,
      log,
      start,
      control: settle,
      motion,
      celebrate,
      notice,
      hideNotice,
    }),
    [
      settle,
      data,
      alertTab,
      today,
      snapshot,
      change,
      configure,
      notify,
      log,
      start,
      motion,
      celebrate,
      notice,
      hideNotice,
    ],
  );
  return <Flow.Provider value={store}>{children}</Flow.Provider>;
}
