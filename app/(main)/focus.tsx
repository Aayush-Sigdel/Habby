import { View, ScrollView, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useIsFocused } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  BellOff,
  ChevronDown,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from '@/components/icons';
import { useFlow } from '@/store';
import { useShop } from '@/services/purchases';
import { askForAlerts } from '@/services/alerts';
import { showFirstScreen } from '@/services/splash';
import { sunStage } from '@/domain/sun';
import { activeScene } from '@/domain/catalog';
import { Backdrop } from '@/components/Scene';
import { SessionClock } from '@/components/SessionClock';
import { FocusCompanion, FocusWeek } from '@/components/FocusCompanion';
import { Confirm, IconButton, Label, Row, s, Tap, ink, white } from '@/components/ui';
function Awake() {
  useKeepAwake('flow.timer.visible', { suppressDeactivateWarnings: true });
  return null;
}
function finishTime(deadline: number) {
  return new Date(deadline).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
export default function Focus() {
  const { data, start, control, configure, today, notice } = useFlow();
  const { prefs, session } = data;
  const { owned } = useShop();
  const art = activeScene(data, owned);
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const routine =
    session?.routine ??
    data.routines.find((t) => t.id === prefs.selectedRoutine) ??
    data.routines[0];
  const resting = session?.phase === 'break';
  const running = !!session?.deadline;
  const pausedBreak = resting && !running && session.remainingMs < routine.break * 60000;
  const label = !session
    ? 'Start focus'
    : running
      ? 'Pause'
      : resting
        ? pausedBreak
          ? 'Resume break'
          : 'Start break'
        : 'Resume';
  const Icon = running ? Pause : Play;
  const toggle = () => (session ? control('toggle', session) : start(routine));
  const reset = () => {
    if (!session) return;
    const clear = () => control('end', session);
    if (resting) clear();
    else
      Confirm(
        'End this session?',
        'This unfinished session won’t add focus minutes.',
        'End session',
        clear,
      );
  };
  // Larger system text needs more space for controls, including a wrapped
  // session name. Keep the actions independent of the scroll position.
  const compact = height < 720 || fontScale > 1.12;
  const largeType = fontScale > 1.6;
  const feedback = notice && !notice.undo ? notice.title : undefined;
  const shorten = largeType && !session && !feedback && routine.break > 0;
  const routineLength = routine.break
    ? routine.focus + ' min focus   ·   ' + routine.break + ' min break'
    : 'No break scheduled';
  const earned = !!notice?.focusId && (!session || session.phase === 'break');
  const style = { backgroundColor: '#142F405C', borderColor: '#FFFFFF5C' };
  return (
    <View style={{ flex: 1, backgroundColor: ink }}>
      {focused && running && prefs.keepAwake && <Awake />}
      {focused && <StatusBar style="light" />}
      <Backdrop scene={art} active={focused && (!session || running)} />
      {/* Keep both the header and the actions outside scrolling content so
          large text cannot slide underneath Android's status icons. */}
      <View style={[s.gutter, { paddingTop: insets.top + (compact ? 10 : 18) }]}>
        <Row between gap={4}>
          <Label
            accessibilityRole="header"
            color={white}
            size={28}
            weight="black"
            style={s.flex}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            Focus
          </Label>
          <IconButton
            icon={ImageIcon}
            label="Timer backgrounds"
            color={white}
            style={style}
            onPress={() => router.push('/background')}
          />
          <IconButton
            icon={prefs.notifyTimer ? Bell : BellOff}
            label={prefs.notifyTimer ? 'Turn off timer alerts' : 'Turn on timer alerts'}
            color={white}
            style={style}
            onPress={async () =>
              configure({ notifyTimer: !prefs.notifyTimer && (await askForAlerts(prefs)) })
            }
          />
          <IconButton
            icon={SlidersHorizontal}
            label="Focus settings"
            color={white}
            style={style}
            onPress={() => router.push('/settings')}
          />
        </Row>
      </View>
      <ScrollView
        onLayout={showFirstScreen}
        style={{ flex: 1, minHeight: 0 }}
        contentContainerStyle={[s.gutter, { flexGrow: 1 }]}
        showsVerticalScrollIndicator={compact}
      >
        <View
          style={{
            flexGrow: 1,
            flexShrink: 0,
            paddingVertical: largeType ? 5 : compact ? 8 : 24,
            justifyContent: 'center',
            alignItems: 'center',
            gap: largeType ? 6 : 10,
          }}
        >
          <SessionClock
            showProgress
            session={session}
            minutes={routine.focus}
            size={Math.min(width * 0.245, 112)}
            maxFontSizeMultiplier={1.12}
            color={white}
            above={(fraction) => (
              <>
                <FocusCompanion
                  compact={compact}
                  stage={sunStage(session, fraction, earned)}
                  earned={earned}
                  running={running}
                  paused={!!session && !running}
                  breakTime={resting}
                />
                {session ? (
                  <Label
                    size={feedback ? 17 : 19}
                    color={feedback ? '#FFF4BD' : white}
                    weight="heavy"
                    numberOfLines={2}
                    style={{ textAlign: 'center' }}
                  >
                    {feedback ?? (resting ? 'Take a break' : routine.name)}
                  </Label>
                ) : (
                  <Tap
                    accessibilityLabel="Choose a routine"
                    accessibilityValue={{ text: routine.name }}
                    style={[
                      s.row,
                      {
                        gap: 10,
                        borderRadius: 30,
                        paddingHorizontal: 19,
                        ...style,
                        borderWidth: 1,
                      },
                    ]}
                    onPress={() => router.push('/routines')}
                  >
                    <Label
                      size={17}
                      color={white}
                      weight="heavy"
                      numberOfLines={1}
                      style={{ flexShrink: 1 }}
                    >
                      {routine.name}
                    </Label>
                    <ChevronDown size={17} color={white} />
                  </Tap>
                )}
              </>
            )}
          />
          <View
            style={{
              borderRadius: 18,
              paddingHorizontal: 14,
              paddingVertical: largeType ? 4 : 6,
              backgroundColor: '#102D46AD',
            }}
          >
            <Label
              accessibilityLabel={shorten ? routineLength : undefined}
              color={white}
              size={15}
              style={{ textAlign: 'center' }}
            >
              {!session && feedback
                ? feedback
                : session?.deadline
                  ? (resting ? 'Break ends at ' : 'Finishes at ') + finishTime(session.deadline)
                  : pausedBreak
                    ? 'Break paused'
                    : resting
                      ? 'Ready for a break?'
                      : session
                        ? 'Paused'
                        : shorten
                          ? routine.focus + 'm focus · ' + routine.break + 'm break'
                          : routineLength}
            </Label>
          </View>
        </View>
        {!session && (
          <View style={s.center}>
            <FocusWeek today={today} focus={data.focus} />
          </View>
        )}
        <View style={{ flexGrow: 0.45, minHeight: compact ? 8 : 22 }} />
      </ScrollView>
      <View style={[s.gutter, { flexShrink: 0, paddingBottom: compact ? 6 : 18 }]}>
        <View style={{ alignSelf: 'center', gap: compact ? 3 : 8, width: '100%', maxWidth: 340 }}>
          <Tap
            accessibilityLabel={label}
            onPress={toggle}
            style={[
              s.center,
              s.row,
              { gap: 10, backgroundColor: white, borderRadius: 24, minHeight: 62, padding: 12 },
            ]}
          >
            <Icon fill={ink} color={ink} size={20} />
            <Label size={18} weight="black" style={{ flexShrink: 1, textAlign: 'center' }}>
              {label}
            </Label>
          </Tap>
          {session ? (
            <Tap onPress={reset} style={[s.center, s.row, { gap: 8 }]}>
              <RotateCcw color={white} size={16} />
              <Label size={15} color={white}>
                {resting ? 'Skip break' : 'End session'}
              </Label>
            </Tap>
          ) : (
            <Tap onPress={() => router.push('/background')} style={[s.center, s.row, { gap: 8 }]}>
              <ImageIcon size={16} color={white} />
              <Label color={white} size={15} style={{ flexShrink: 1, textAlign: 'center' }}>
                {art.title}
              </Label>
            </Tap>
          )}
        </View>
      </View>
    </View>
  );
}
