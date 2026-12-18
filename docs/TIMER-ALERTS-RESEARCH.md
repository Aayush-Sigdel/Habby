# Background timer alerts for Flow

**Use opt-in local completion alerts.** Flow already has the deadline. Keep it offline, with no additional permissions, account or server. Keep the optional silent Android countdown independent of delivery.

[Remote push](https://docs.expo.dev/push-notifications/push-notifications-setup/) adds a sender, tokens, FCM credentials and network delivery. [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) supports local notifications in Expo Go. Android remote push requires a development build.

## How completion works

Reviewed React Native 0.88.2 and installed `expo-notifications` 58.1.12.

- [Timer logic](../src/domain/timer.ts) and the [store](../src/store.tsx) persist a wall-clock deadline, freeze remaining time on pause and reconcile on return. Credit focus once even after process death. Manual clock changes can shift completion.
- [The planner](../src/domain/reminders.ts) schedules one running phase plus break completion for automatic breaks. [Alerts](../src/services/alerts.ts) uses `scheduleNotificationAsync` with `SchedulableTriggerInputTypes.DATE`. Taps open Focus. [Foreground handling](../src/services/localNotifications.ts) suppresses duplicate system feedback.
- On refresh, cancel obsolete requests by ID, then dismiss stale timer cards. While away, retain the newest due completion through a phase change. Opening Flow, pausing, replacing, resetting or opting out clears obsolete cards. Habit reminders retain their own rules. With JS stopped, both completions may remain visible until return.
- [Expo’s scheduler](https://github.com/expo/expo/blob/sdk-58/packages/expo-notifications/android/src/main/java/expo/modules/notifications/service/delegates/ExpoSchedulingDelegate.kt) saves requests before setting alarms. Failed schedules now trigger targeted cancellation and retry on the next refresh, even if cancellation failed in the same process.

## Permission and timing risks

- Timer controls call `askForAlerts(prefs)` on opt-in to offer Settings for a blocked channel. Keep `askForAlerts()` for general reminders. Refresh checks [Android 13+ notification permission](https://developer.android.com/develop/ui/compose/notifications/notification-permission) (`POST_NOTIFICATIONS`) and the [selected channel](https://developer.android.com/develop/ui/compose/notifications/channels) without prompting. Silent channels can still show text. Respect [Do Not Disturb](https://developer.android.com/develop/ui/compose/notifications). Keep titles generic and private.
- SDK 58 `bestEffort` uses `setAndAllowWhileIdle` without exact access on Android 12+ and `setExactAndAllowWhileIdle` with access. [Doze limits both](https://developer.android.com/training/monitoring-device-state/doze-standby) to once per nine minutes per app. A five-minute break alert can arrive late. Tell users “Android may delay or silence alerts. Your session still counts.”
- Expo’s [boot receiver](https://github.com/expo/expo/blob/sdk-58/packages/expo-notifications/android/src/main/AndroidManifest.xml) restores future alarms. [Android 15+ force-stop](https://developer.android.com/about/versions/15/behavior-changes-all) cancels pending intents. Reconcile on relaunch without replaying missed alerts.
- Skip [Play-restricted `USE_EXACT_ALARM`](https://support.google.com/googleplay/android-developer/answer/16558241?hl=en). If measured delays justify `SCHEDULE_EXACT_ALARM`, it needs a manifest change and special access, usually denied on fresh Android 14+ installs. [SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/#getexactalarmpermissionsasync) provides `getExactAlarmPermissionsAsync` and `requestExactAlarmPermissionsAsync`. [Revocation cancels exact alarms](https://developer.android.com/develop/background-work/services/alarms). Recheck and rebuild schedules after changes. Reserve `alarmClock` delivery for genuine alarms.

## Countdown and controls

- [Expo’s sticky option](https://github.com/expo/expo/blob/sdk-58/packages/expo-notifications/android/src/main/java/expo/modules/notifications/notifications/presentation/builders/ExpoNotificationBuilder.kt) sets ongoing status. It cannot tick. [SDK 58 widgets](https://docs.expo.dev/versions/v58.0.0/sdk/widgets/) offer custom cards outside Expo Go without a documented countdown field.
- The [native Android module](../modules/flow-timer/android/src/main/java/com/arnapurnalabs/flow/timer/FlowTimerModule.kt) gives the silent card its own ID and low-importance channel. [Android’s chronometer](https://developer.android.com/reference/android/app/Notification.Builder) uses `setWhen(deadline)`, `setUsesChronometer(true)` and `setChronometerCountDown(true)`. On API 26 and later, `setTimeoutAfter(deadline - now)` removes the card on expiry. People can dismiss the card without ending a session. API 24 and 25 keep the local completion alert only. Expo Go has no custom Kotlin modules.
- Prefer opening Focus for Pause and Resume. [Expo category actions](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/#notificationaction) can foreground Flow. For native actions without opening it, use [immutable explicit intents](https://developer.android.com/privacy-and-security/risks/pending-intent) to a private receiver. Reconcile first, validate session ID, phase, revision and expected state, then persist once and reschedule. Both phases share an ID.
- Let Android draw the clock. Avoid polling and wake locks. Flow blocks foreground services. They require [eligible service types and permissions](https://developer.android.com/develop/background-work/services/fgs/service-types) plus [Play justification and video](https://support.google.com/googleplay/android-developer/answer/13392821?hl=en). A short service lasts about three minutes.

## Rollout checks

- Extend [mocked delivery tests](../tests/delivery.test.ts) with physical Android 13 and 15+ checks across two manufacturers. Record drift offline, locked and in Doze. Test process death, reboot and force-stop separately. Require correct phase and one credit on return.
- Expect one pending timer, two with automatic break, zero on pause or reset. Race pause against expiry. Verify no duplicate feedback or lost habit cards.
- Test denied permission, channel mute and DND. Require visible phase text, [48 dp in-app controls](https://developer.android.com/guide/topics/ui/accessibility/apps), large fonts and one TalkBack announcement per transition. Verify Android and iPhone Expo Go previews with the native bridge absent.
