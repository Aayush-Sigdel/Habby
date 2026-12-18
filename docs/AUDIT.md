# Flow Android · baseline review

Revision `922f3ef`, 18 December 2026. See [29 baseline captures](screens/before/). These are **390 × 844 React Native Web renders** from a disposable copy, with auth, billing, analytics, date picker and database calls isolated, native Lottie replaced with lottie-web, and timed guide overlays hidden. The subscription check was bypassed only for inspection. The auth route only redirects to the paywall. Input focus, sheet heights, typography, native permissions and animation timing can differ on Android. This is a heuristic review. No end-user interviews are implied.

## First-run experience

| Original flow | Friction | Change |
| --- | --- | --- |
| [Welcome](screens/before/welcome.png) | The purple otter dominates. “Initiate” gives no clue about the next action. | Introduce one recurring illustrated character and lead directly to the first habit. |
| [Intro](screens/before/onboarding.png), [focus slide](screens/before/slide2.png), [trophy slide](screens/before/slide3.png) | Three unrelated illustrations and jargon delay tracking. Skip still leads to a subscription check. | Replace with a skippable choice of real starter habits. |
| [Anxiety](screens/before/q1.png), [time](screens/before/q2.png), [discipline](screens/before/q3.png), [procrastination](screens/before/q4.png), [planning](screens/before/q5.png), [visibility](screens/before/q6.png) | Six binary questions require personal reflection without materially adapting the app. | Eliminate all six. Give encouragement after an action. |
| [Habit goal](screens/before/habitGoal.png), [focus goal](screens/before/focusGoal.png) | Two more questions precede any goal setting. | Let the user actually choose a target and schedule. |
| [Contract](screens/before/contract.png), [paywall](screens/before/paywall.png) | Signature wall, sample prices and unsupported sync claims undermine trust. A fresh install has default habits, which can bypass welcome and enter a blocked main route. | Remove contract, Pro and authentication gates. Put optional cosmetic purchases in Focus only. |

## Daily use

| Area | Observations | Action |
| --- | --- | --- |
| [Home](screens/before/home.png) | Header counters, calendar, three statistics and vertical timeline push core actions down. A chevron means completion. Starter data includes developer tasks. | One daily summary, completion control with undo, real empty state, visible add action. |
| [Habits](screens/before/habits.png) and [editor](screens/before/habit-editor.png) | Editor exposes weekday controls but save ignores them and schedules daily reminders. Check, counter and timer flows disagree across screens. | One date-aware schedule and history, flexible targets, common edit and log actions, archive without losing history. |
| [Tasks](screens/before/tasks.png), [list](screens/before/list-editor.png), [task editor](screens/before/task-editor.png) | Widget jargon, limited free lists and pins, task date ignored on save. | Free lists, pins and notes. Retain actual due dates. Separate optional reminders. |
| [Focus](screens/before/focus.png), [running](screens/before/running.png) | Strong countdown, but the routine picker and segmented bar compete for attention. An interval decrements global state and drifts in background. | Focus-first countdown with a persisted deadline, quiet motion, recovery after process loss. |
| [Wallpapers](screens/before/background.png) | One-at-a-time browsing, changing scenes and personal uploads cost points. An “Animated” entry points to a JPEG. | Gallery, previews, free uploads, one-time packs and an actual motion setting. |
| [Calendar](screens/before/calendar.png) | Daily, weekly and monthly totals count unscheduled habits and dates before creation. Undated tasks appear every day. | Separate weekly goals, preserve history and show only applicable totals. |
| [Settings](screens/before/settings.png) | Overlapping currency, theme, subscription, routine and management controls in a single long screen. | Group settings, use presets and move routine editing closer to the timer. |
| [Contact](screens/before/contact.png), [help](screens/before/help.png), [privacy](screens/before/privacy.png), [terms](screens/before/terms.png) | Unverified third-party contact details, Pro guidance and inaccurate sync claims. | Remove unverified links, make support configurable, explain local storage and optional Play transactions. |

## Baseline engineering risks

- Expo Doctor passed 14 of 18 checks. Unsupported displayName, missing expo-asset, mismatched picker and calendar versions and checked-in native files out of sync with the config were flagged.
- Android references three absent widget classes and an uninstalled widget provider. The merged app risked crashing at startup. Gradle also pointed at the sample debug key for release.
- The provider evaluates synchronous database reads on every render via useRef(loadInitialState()). Every timer tick propagates through the same context. Habit and task writes are delayed a second, allowing a process kill to lose the last action.
- Smoke-test “first habit within 30 seconds”, single-tap logging, interruption recovery and coming back after missed days with real users before launch. Collect consented observations, never habit content. Report task success and elapsed time, with device and build type. Debug emulator timing cannot validate retail-device targets.
