# Flow · Android verification

**Mobile testing complete (owner-reported).** Verification of the signed Play build and live billing for all six packs remains pending.

## Background packs · 25 December 2026

- TypeScript, 155 app tests and 22 verifier tests passed. The tests cover the six product IDs, pack isolation, fallback after revocation and unique image files.
- The 390 × 844 headless walkthrough passed on 49 screens. It expands each art pack, opens the final scene, toggles the full artwork and returns to the timer. A separate browser check opened all [24 works](art-packs.jpg), decoded each portrait and confirmed the artist credits and locked state.
- The Android development bundle included all 28 WebP portraits and 28 thumbnails. Each file matched the project bytes. The 24 new pairs add about 10.2 MiB of assets.
- These checks used development assets and preview mode. No signed release or Google Play payment was created.

## Earlier Android runs

Debug records · 19 December 2026 · package `com.pyritestudio.flow` · version 1.0.0 (1) · debug only

[Design comparison](review.html) · [Original review](AUDIT.md) · [Play checklist](PLAY.md) · [Reproduce these checks](../README.md#checks)

## Package change

The debug app now installs under a new Android application ID. Export a manual backup before switching to keep your habit and task history. Purchases, photos and running sessions are excluded from backups. The earlier Android device observations, screen captures, Expo Go snapshot, browser walkthroughs and timing results below describe the 18 December build.

## Historical debug results

| Check | Result | Scope |
| --- | --- | --- |
| Clean install | Passed | Installed both lockfiles in a fresh source copy, type-checked, regenerated license notices and prebuilt Android. Autolinking resolves the timer, widget and Play verifier under the new package. |
| SDK | Passed | Expo SDK 58, React Native 0.88, Expo Doctor 20 of 20 checks, Expo package versions compatible. |
| Android debug package | Passed | Valid Android Debug certificate, API 24 minimum, API 36 target and API 37 compiler. Verified permissions, non-exported widget receiver, backup and cleartext settings, disabled checkout, identical copies of all ten illustrations and four fonts, ZIP alignment and all 56 native libraries on arm64 and x86_64. |
| App tests | 154 passed | Includes schedule changes, missed days, migrations, SQLite rollback, timers, reminders, notification routing, widget state, backups and Play client behavior. |
| Verifier tests | 22 passed | Injected Play and Pub/Sub clients, synthetic receipts and purchase notifications. Live verification still needs merchant, messaging and Play test configurations. |
| Dependency audit | 0 known findings | npm audits for both the app and the verifier at the time of the checks. This covers the installed npm dependencies only. |
| Layout | 196 states passed | The same 49 checks at 390 × 844, 320 × 640, 360 × 740 and 768 × 1024 using Chromium, React Native Web and a fixed development bundle. |
| Android 16 startup | Historical observation | The emulator recorded startup and input timeouts. |
| Browser startup | 7 checks passed | Five viewports and two network failure scenarios after the JavaScript download. |
| Expo Go | SDK 58 preview | Checked the manifest and development JavaScript downloads against the served snapshot and verified the font assets. Native timer and widget modules require the Android app. |

[29 baseline captures](screens/before/) show the original app with native dependencies isolated. The [current gallery](screens/after/) includes 49 walkthrough captures at 390 × 844 and two startup checks on smaller screens. The app and verifier suites also passed under UTC, America/Los_Angeles, Asia/Kathmandu and Pacific/Kiritimati. The browser harness substitutes storage, billing, pickers, notifications and native services. Its checks cover layout, navigation and interaction logic. They cannot verify an Android permission prompt, an actual delivery time or a Google Play charge.

The walkthrough inspects Chromium’s accessibility tree for missing names on buttons, tabs, switches, checkboxes, radios, links and text or numeric fields. It checks the bounds of enabled controls that can be hit at their center. A 24-pixel browser time field was enlarged to 48 pixels. On Android, the date and time controls already open native pickers. The browser gate is 44 × 44 CSS pixels, with tighter checks on date cells and the primary timer control. These checks cannot evaluate spoken wording, TalkBack navigation order or native touch handling.

The 18 December debug APK had SHA-256 `2d6e9ba31f9561bac38e6659f967478a25eb8b571df8e0cc3df642879b761141`. The final Android 16 check used a debug update with the revised JavaScript. After Gradle rebuilt the standalone debug APK, all 1,486 shared APK entries matched the update byte for byte. Only signature metadata appeared in one archive alone. Rebuilding locally may produce a different file, for example when using a different debug certificate.

### Manual Android workflow

The [build workflow](../.github/workflows/build.yml) passed actionlint and ShellCheck. We checked its action inputs against the pinned revisions and exercised nine version code cases. [Signing](../scripts/sign-android.sh) passed on synthetic ZIP fixtures with temporary JKS and PKCS12 credentials. Missing secrets, an incorrect password and the sample Android debug key were rejected. Temporary key files were removed on success and failure. Neither a release build nor a hosted Actions run was performed. The first approved run still needs the [environment secrets](../README.md#one-time-setup) and a real upload key.

## What changed under load

The [scale test](../tests/scale.ts) fills 100 habits with 180 days of history each and creates 400 tasks. It opens each view at 390 × 844, counts mounted rows after 800 ms, tests check-in and undo where available, then scrolls to the last entry. The initial implementation rendered every row, including those far off screen. The [current lists](../src/components/ListScreen.tsx) render a window around the visible rows.

| View | Initial rows before | Initial rows after | Browser elements before | Browser elements after |
| --- | ---: | ---: | ---: | ---: |
| Today | 100 | 23 | 1,490 | 544 |
| Habits | 100 | 13 | 6,623 | 1,329 |
| Progress, week | 100 | 21 | 1,337 | 459 |
| Tasks | 400 | 31 | 3,542 | 869 |

All four views reached the last row. This table shows the latest run at a fixed viewport. Counts vary with device size and scheduling. Across runs while the screens were being refined, Tasks initially mounted between 31 and 43 rows. Once scrolled to the bottom of the latest run it had mounted 67 of the 400 tasks. This measures render work in a browser. It provides no measurements of Android startup, dropped frames, battery use or memory.

The [migration tests](../tests/domain.test.ts) also cover Habby’s starter date, amounts left behind by a change of habit type and backup compatibility. The browser walkthrough verifies that a declined reminder is reported at save time for habits and tasks. It also checks the legibility of calendar dates, units after a check-in and the earlier quantities on a converted habit.

The [record tests](../tests/records.test.ts) use SQLite and a collection of 500 habits to check that one log change writes one habit. A timer saves its deadline and phase changes. Only the [visible clock](../src/components/SessionClock.tsx) ticks each second. Android can draw the [countdown card](../modules/flow-timer/) independently.

### Optional UI dependency

Flow uses its own tab bar and headers. Its Android routes do not call Expo Router’s native toolbar. We compared two otherwise matching self-contained development APKs with the same SDK, architectures and debug build settings.

| Measurement | With `@expo/ui` | Without `@expo/ui` |
| --- | ---: | ---: |
| Debug APK | 82,204,200 bytes | 75,078,675 bytes |
| Embedded development JavaScript | 11,281,384 bytes | 11,018,010 bytes |
| Uncompressed Android DEX files | 71,510,228 bytes | 53,856,800 bytes |

The debug APK shrank by 7.13 MB (8.7%). The experiment compares complete packages, including changes in transitive native code. After separate changes to the launch screen, font scaling and reset handling the package measured 75,080,515 bytes. Packaging the new illustration layers brought the debug APK to 75,572,016 bytes. The 18 December debug APK with offline fallbacks and the revised timer controls was 75,596,472 bytes. Measure Play download sizes separately after approval.

### Welcome artwork

The first Android 16 test stalled during the initial draw. The main thread was inside an SVG layout event when Android collected its trace. The [original illustration source](../scripts/illustrations.tsx) now generates transparent PNGs before packaging. [Mango](../src/components/Sprout.tsx) can still wave and blink independently of the meadow. The app waits for the artwork on first launch and keeps a fallback for a slow connection in Expo Go.

A matched browser comparison at 390 × 844 found 81 SVG shapes before and 5 after. The overall element count fell from 155 to 65. The [layout test](../tests/layout.mjs) decodes all four welcome images and checks the remaining icons for unexpected growth. These numbers describe the browser view tree.

The [startup walkthrough](../tests/startup.mjs) delays four font files, the meadow and the eyes, then repeats with all six requests rejected. It verifies the [self-contained fallback](screens/after/offline-fallback.png), platform typeface, working actions and recovery when delayed downloads arrive. Five more runs at 320 × 480, 320 × 520, 320 × 568, 360 × 610 and 390 × 844 verify that both [welcome actions](screens/after/compact-welcome.png) fit without scrolling at the default text size. The smallest viewports represent usable space. The test does not simulate Android’s full system UI or font scaling.

The font wait is capped at 2.2 seconds. If artwork is still pending, a compact version of Mango is in the JavaScript bundle. A newly installed Expo Go client still needs a connection to fetch that bundle. The standalone debug APK includes the full artwork and fonts.

## Android checks

See the [Android captures](screens/android/) and the [listing draft](LISTING.md). Use only fictional entries on an isolated test install. Run `npm run qa:sample` to generate a dated sample under `.expo/qa/`. Copy that file into Downloads and open **Settings → Restore backup**. Confirming a restore replaces the app’s local entries.

The Android 8.1 (API 27, x86_64) software emulator ran the standalone debug app with fictional data. Replacing a previous Flow debug installation upgraded SQLite schema 2 to 3. The original reading habit, daily schedule and completed check-in were preserved. SQLite reported a clean integrity check. The separate compatibility tests cover the original Habby schema.

- Added the [home widget](screens/android/home-widget.png) from Settings and confirmed the launcher offered placement. Its saved snapshot contained dated counts for today and tomorrow, with no habit names, notes or task text.
- Turned on the bell in Focus. Android showed a [native countdown](screens/android/timer-shade.png) after returning home. Tapping it reopened the [running session](screens/android/device-running.png). Pause removed the countdown and finish alarm. The non-waking midnight widget refresh remained. Resume created a new deadline.
- Killed the background process using Android’s activity manager. The system retained the alarm and live countdown. Reopening the app preserved the deadline. This differs from a user force-stop, which can clear scheduled work.
- The first cold widget tap reopened Today after Android recreated an existing task. The [Android plugin](../plugins/withAndroid.js) now retains the latest Flow destination in [the activity intent](https://developer.android.com/reference/android/app/Activity#onNewIntent(android.content.Intent)) before handing it to React Native. Repeated the process kill and widget launch after the change. A new app process opened [Focus with the same running deadline](screens/android/restored-session.png).
- Left the launcher visible and killed the background process again. Four seconds before the deadline no Flow process was alive. Android dispatched [one completion alert](screens/android/completion-alert.png) and removed the countdown. The only remaining alarm was the widget’s midnight refresh.
- Tapped the completion alert on a 25-minute run. SQLite showed a single daily total of 1,500 seconds and a five-minute break with no deadline. The first attempt opened Today, where the break card opened [Focus](screens/android/earned-sun.png). Skipping the break cleared the session. An in-place debug update preserved the [completed habit](screens/android/check-in.png), 1,500 seconds and the empty session. SQLite integrity passed again.
- Changed how [the launch screen](../app/index.tsx) and [notification listener](../src/services/alerts.ts) handle a cold tap. Retested with a three-minute timer, a previous total of 25 minutes and a manual one-minute break. Five seconds before expiry the process was absent. Android delivered a single “Focus complete” alert. Tapping it [opened Focus with the break ready](screens/android/alert-reopened.png). SQLite held exactly 1,680 seconds and a paused 60,000 ms break. Skipping the break cleared the session and left the 28-minute total unchanged. After another in-place debug update, a comparison in both directions found all 13 SQLite records unchanged.
- Opened the sample JSON through Android’s Downloads provider. The [confirmation](screens/android/restore-confirmation.png) reported three habits and three lists or notes. After [restoring](screens/android/backup-restored.png), a field-by-field comparison of SQLite with the sample matched the habits, lists, routines, focus totals and preferences. The session was empty. The widget refreshed to one of two scheduled habits completed and one flexible goal.
- Used Android’s image picker to [select an isolated test image](screens/android/photo-import.png). Flow used a private JPEG and removed the temporary picker copy. Removing the background restored Meadow, left both private folders empty and preserved the SHA-256 digest of the original file. The [gallery tests](../tests/gallery.test.ts) cover double taps, cancellation, navigation away and saving failures.
- Saved an [Android backup](screens/android/backup-saved.png) through the Downloads provider. The exported 2,354-byte JSON file matched the input sample byte for byte, including the order of lists and all logged dates.
- Selected a [truncated backup](screens/android/invalid-backup.png) in Android Files. Flow rejected it before asking to replace anything. Reading SQLite again confirmed every collection still matched the original sample, including the empty session.

### Android 16 first launch

An earlier Android 16 run (API 36, x86_64) reached the welcome screen and the habit picker after an input timeout. Android reported one application-not-responding event for Flow during the initial draw. The main thread was preparing a vector layout event. That observation prompted the illustration changes described above. It does not isolate a single cause. The host uses software CPU and graphics emulation without hardware acceleration.

A retry with one virtual CPU ended twice in an Android network service failure before the app installed. No Flow result was recorded from that attempt.

With two virtual CPUs the current APK installed and logged React Native startup in airplane mode. The [splash](screens/android/android-16-splash.png) appeared. During launch, closing an unresponsive System UI caused the emulator to lock. System UI repeatedly failed its startup deadline, leaving a black screen. The app remained in the same process but never reached an interactive screen in that run. No Flow crash or input timeout appeared in its event log. We restarted the test emulator with the APK in place.

The emulator’s system service restarted during boot following a system watchdog event and a network stack failure. A temporary boot watchdog setting was cleared before the next Flow launch. We verified that installation against its debug APK, confirmed the standard application startup checks were active, set airplane mode and tested with Android text at 150%. [Welcome](screens/android/android-16-welcome.png) showed both actions. Start a habit opened the [habit picker](screens/android/android-16-picker.png), and Back returned to Welcome.

Explore first opened [Today](screens/android/android-16-today.png) with no entries. We started a [25-minute session](screens/android/android-16-running.png) with alerts off. The system listed the widget provider, with no widget placed and no cached widget file. The timer had no active notification or scheduled finish alarm.

After over a minute on the launcher, [returning to Flow](screens/android/android-16-return.png) brought back the same process and session. The deadline stored in SQLite matched to the millisecond. [Pause](screens/android/android-16-paused.png) cleared it and saved 1,372,911 ms. Flow displayed 22:53 with Resume and End session fully visible. No Flow crash or application-not-responding event appeared during these steps.

The launch command timed out after 26 seconds. Android eventually recorded a launch time of 560,186 ms, over nine minutes. The JavaScript entry point alone took more than five minutes to start under software emulation. We saw skipped frames, and attempted Start a habit again before the picker appeared.

### Android 16 at 200% text

During the same session we changed Android text from 150% to 200%. [Resume and End session](screens/android/android-16-double.png) remained accessible. We [ended the unfinished timer](screens/android/android-16-end.png) and read the database again. SQLite passed integrity checks with no session or credited time.

At 200% [scrolling to the weekly summary](screens/android/android-16-header-before.png) could push the heading under the status bar. The updated layout keeps the heading and controls outside the scrolling area and abbreviates long duration text while keeping the full accessible label. The short-window test checks both edges while scrolling.

On the next debug update Android started Flow for a package broadcast. The system recorded a [startup timeout](screens/android/android-16-startup-timeout.png) in that process. The main thread sample was in Android’s `TrafficStats.init` during `ActivityThread.handleBindApplication`, before a Flow screen was drawn. This is a different trace from the earlier illustration issue. It does not establish the cause. Android later logged an input timeout waiting for a window focus event. Selecting Wait revealed [Today at 200%](screens/android/android-16-largest-today.png), but the dialog recurred. We could open [the revised Focus screen](screens/android/android-16-largest.png). The heading, duration, weekly progress, Start and background selector all fit between the bars at 200%. Swiping up kept the controls in view.

### Android 13 permissions and text size

On a separate Android 13 emulator (API 33, x86_64) we installed the debug APK with the lighter illustrations and switched on airplane mode before [the first launch](screens/android/android-13-welcome.png). The software emulator had timeouts in System UI and the phone service during startup. Flow resumed in the same process. The event log recorded no crash or application-not-responding event for Flow in this run.

- Opened the [reading template](screens/android/android-13-picker.png), chose [three days a week](screens/android/android-13-weekly.png), returned home and increased Android text to 150%. The [draft](screens/android/android-13-large-text.png) kept the goal. Checking it off changed the total from [zero](screens/android/android-13-weekly-saved.png) to [one of three](screens/android/android-13-logged.png).
- Flow requested notification access only after tapping [the bell](screens/android/android-13-alerts.png). After declining, [the timer continued](screens/android/android-13-denied.png) with no active notification or completion alarm. Granting the permission during the same session produced one [live countdown](screens/android/android-13-countdown.png) and one finish alarm for the original deadline. Tapping it returned to [the active timer](screens/android/android-13-active.png).
- [Pause](screens/android/android-13-paused.png) cleared both the countdown and the alarm. After confirming [End session](screens/android/android-13-end.png), [Focus reset to 25 minutes](screens/android/android-13-focus.png). A copy of SQLite and its write-ahead log passed the integrity check. The database showed the weekly target of three, one check-in, no session and no focus minutes.

At 150% the [Start button in this iteration](screens/android/android-13-before-fix.png) was mostly below the fold. The current controls stay above the tabs while the details scroll. The [layout checks](../tests/layout.mjs) verify the primary action for idle, active, paused and break states. A 320 × 480 viewport also checks that scrolling changes the visible details without moving Start.

### Interrupted reset

The host stopped the emulator for memory pressure after [Clear data](screens/android/confirm-clear.png) was confirmed. On restart, SQLite passed its integrity check and contained no habits, lists, photo entries, focus history or active session. The saved JSON backup in Downloads was unchanged. The previous widget totals were still on disk before opening Flow. Opening the [welcome page](store/screens/08-welcome.png) removed them.

Flow now clears the widget cache before committing a reset. The [Settings tests](../tests/settingsData.test.ts) pause the widget call, change the data, navigate away, simulate a refused database write and exercise both a successful retry and a permanent failure. The last case reports incomplete cleanup. The tests use controlled callbacks. The emulator interruption occurred before this change.

### Android code shrinking

Android 16 debug logs flagged four Kotlin enums in the SDK 58 modules. Expo Modules v2 reads their entries and a property via reflection. The installed haptics classes `NotificationType`, `ImpactStyle` and `HapticType` and SQLite’s `SQLAction` lack the v2 marker that normally applies consumer rules. Other SDK rules provide some overlapping protection.

Flow adds [member rules](../plugins/flow-enums.pro) for just those four types to the generated Android shrinker configuration. Repeated clean Android generation produced the same Gradle file with one reference. The Android build-tools 37 parser accepted the rules with no app inputs. The debug warning can still appear because the upstream classes have not changed. Testing optimized runtime behavior is deferred until owner approval. See [Android's keep rules](https://developer.android.com/topic/performance/app-optimization/add-keep-rules).

## Optional purchases

The [paid build tests](../tests/playBuild.test.ts) check app identity, product IDs and explicit selection of verification settings. We tested the Android development JavaScript with a throwaway public key and checked that the paid configuration rejects a missing key. The mocked Play flow covers an invalid signature, pending payments, the order of access and acknowledgement, a failed acknowledgement followed by a successful restore, offline behavior and duplicate taps. No purchase tokens are stored in the pack cache.

The [Kotlin receipt tests](../modules/flow-play/android/src/androidTest/java/com/pyritestudio/flow/play/PlayVerifierTest.kt) use disposable keys. Five isolated JVM tests passed. They do not establish that the real Play key, app ID and region-specific prices are configured correctly. To reproduce the device tests, use `./gradlew :flow-play:connectedDebugAndroidTest` in the generated Android directory. Test the [paid workflow](../README.md#paid-backgrounds) with Play license testers after setup and release approval.

With checkout disabled the app still offers free scenes, photo import and previews. The [client tests](../tests/purchases.test.ts) mock the Android bridge, encrypted store and network. They run the installed Expo IAP JavaScript, including offer selection and receipt filtering. Pending payments stay locked. A previously verified pack survives a stale inventory after checkout and an offline restart. A confirmed revocation removes access immediately. An absence requires a second successful check after at least a day, even if a different pack lacks a price.

The [server tests](../verifier/verifier.test.js) and [delivery tests](../verifier/rtdn.test.js) exercise receipt validation, acknowledgement, refunds with and without revocation, authenticated purchase updates, retries and duplicate deliveries. [Live QA](../verifier/README.md) still needs a Play-installed test app, real configuration and test payment methods. No Cloud service was deployed and no payments were processed.

## Optional usability study

The redesign addresses avoidable friction. Completion rates, retention and satisfaction still need observation. The **Try it** panel in the [review](review.html) provides prompts, a stopwatch and a CSV export. The portable HTML generated by `npm run review` also includes a sample backup dated to the local day. The [report checks](../scripts/review.mjs) compare downloaded backups against the validated sample across a leap day and New Year, exercise both sides of the 30-second target and verify that cancelling a reset preserves results.

For a follow-up study, use five volunteers with different Android phones. Give each person a fresh test installation with dummy data, avoid coaching and record only task success, time and the confusing step with their consent.

| Question | Task | Suggested acceptance criterion |
| --- | --- | --- |
| Can people get started? | Add reading and log it from the welcome screen. | Four of five finish in 30 seconds without help. |
| Can people recover from mistakes? | Undo a check-in and correct yesterday’s water total. | All five restore the intended amount without editing today. |
| Is a flexible week clear? | Plan a walk on any three days per week. Skip a day and explain what changed. | Four of five understand the goal and the weekly reset. |
| Does Focus stay trustworthy? | Start, background, pause, resume, finish and skip the break. | Exactly one credit per completed session, with no credit for an abandoned timer. |
| Can people keep tracking for free? | Change a free scene and preview a paid pack. | All five can return to tracking and explain what costs money. |

## Play release verification

After approval, use a Play-installed sales build and license testers. For each [one-time product](LISTING.md#one-time-products), compare the localized Google Play price with checkout and verify the unlocked scenes against the generated product list. Check pending payments, acknowledgement, refunds, revocation and same-account restore. Follow the [launch checklist](PLAY.md) for signed build checks and policy declarations.
