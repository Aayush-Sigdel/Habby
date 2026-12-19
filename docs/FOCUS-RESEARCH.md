# Mango and the Focus sunrise

Flow rewards time someone actually spent with the timer. A small sunrise forms behind Mango, the yellow and orange version of the illustrated companion. One ray lights up at each quarter of a focus session. The last one needs a successful save. A sun in the weekly strip means at least one finished session started that day. People can take a break right away.

## Why this approach

- **Make starting easy.** A saved routine or a timer habit is one tap away. In [Lally’s field study](https://onlinelibrary.wiley.com/doi/abs/10.1002/ejsp.674), repeating an action in a stable setting helped it become automatic and one missed opportunity had little effect. [Formation times vary widely](https://pubmed.ncbi.nlm.nih.gov/39685110/). Flow avoids countdowns to supposed automatic habits and penalties after a missed day.
- **Leave room for breaks.** A [student reading study](https://pubmed.ncbi.nlm.nih.gov/42510279/) found better reported mood with self-directed breaks and no significant performance difference. The default 25-minute routine has an editable five-minute break. Zero, skip, pause and automatic breaks are available.
- **Keep rewards light.** [Progress monitoring can help goal pursuit](https://www.apa.org/news/press/releases/2015/10/progress-goals). A [review of gamified cognitive training](https://games.jmir.org/2020/3/e18644/) found higher motivation and higher task demands. Neither result directly measures Flow. The sun and minutes give feedback without attention checks, a leaderboard, paid repairs or a prompt to keep working.
- **Preserve legibility.** The moving character switches to a quiet pose during work. Small rays leave the clock and buttons clear on Meadow, personal photos and pixel backgrounds. The saved minutes appear inline, leaving both break actions reachable. The free daily sun is independent of the optional background packs.

## How a session behaves

1. [Focus](../app/(main)/focus.tsx) starts the chosen routine or opens the timer linked to a habit. [SessionClock](../src/components/SessionClock.tsx) derives remaining time from a persisted deadline. The [sun](../src/domain/sun.ts) reuses that visible clock. There is no new interval and no per-second database write.
2. [Mango](../src/components/FocusCompanion.tsx) takes two quiet breaths at the start or on resume, then stays still. At 25, 50 and 75 percent a short pulse lights another ray. On pause, the background stops and Mango opens its eyes. Resume continues at the stored fraction. Ending early needs confirmation and earns zero minutes.
3. [Settlement](../src/store.tsx) reconciles the running phase against its deadline, including after process loss. A positive change in saved focus seconds triggers the final ray and one announcement with the actual saved minutes. The shared habit celebration and a clock showing zero cannot trigger an award. Cold starts recover credit quietly. The previous day is named for overnight sessions.
4. The break can start automatically, start on request, resume or be skipped. Break time adds no credit. Two sessions on the same date increase minutes and count as one focus day. The [week view](../app/calendar.tsx) uses the stored daily totals. Manual habit corrections cannot earn focus minutes.
5. The [motion preference](../src/store.tsx) respects both Flow and Android settings. The app uses the [SDK 58 SVG](https://docs.expo.dev/versions/v58.0.0/sdk/svg/) and [Reanimated](https://docs.expo.dev/versions/v58.0.0/sdk/reanimated/) libraries. It [cancels animations](https://docs.swmansion.com/react-native-reanimated/docs/core/cancelAnimation/) when inactive. The optional [screen wake](https://developer.android.com/develop/background-work/background-tasks/awake/screen-on) applies only to the visible running timer.

## Check before launch

- [Automated walkthrough](../tests/layout.mjs) covers reload, expired deadline, pause, resume, manual end, foreground save, break controls and saved totals. [Timer tests](../tests/domain.test.ts) cover day boundaries. [Alert checks](TIMER-ALERTS-RESEARCH.md) cover background delivery separately.
- Test [TalkBack roles and announcements](https://reactnative.dev/docs/0.88/accessibility) at 200 percent text, reduced motion and bright photos. Verify readable contrast and [48 dp interactive targets](https://developer.android.com/guide/topics/ui/accessibility/apps).
- Compare five-minute Meadow, Still and animated scene runs on the same phone at equal brightness with [Android Power Profiler](https://developer.android.com/studio/profile/power-profiler). Check the hidden tab, screen-off case and Android’s battery saver separately.
- Ask five testers to distinguish paused from running, find today’s minutes and skip a break. Aim for four unaided successes on each task and zero mistaken credits. These are proposed targets. Only direct observation can validate them.
