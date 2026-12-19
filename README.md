# Flow

An Android habit tracker, task list and focus timer built with Expo SDK 58, React Native 0.88 and TypeScript. Tracking works offline without an account. There are no ads, subscriptions or limits on the number of habits. Three cosmetic background packs are prepared for one-time Google Play purchases. Checkout is disabled by default.

[Design review](docs/review.html) · [Original app audit](docs/AUDIT.md) · [Verification and screenshots](docs/QA.md) · [Play launch checklist](docs/PLAY.md) · [Listing draft](docs/LISTING.md)

## Getting started

Use Node 22.16 or a supported newer version in [package.json](package.json). From the project root, install the two locked dependency trees.

```sh
npm ci
npm --prefix verifier ci
npx expo start --go
```

Scan the development QR in a compatible [Expo Go](https://expo.dev/go) client on the same network. The project targets Android by default. The optional command `FLOW_GO_QA=1 npx expo start --go` also allows an iPhone Expo Go layout preview. Use the same Expo account in the CLI and client when [Expo requests sign-in](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/). These environment flags are only for development.

- **Expo Go** supports the habit, task, timer and background preview flows. Local alerts depend on the host client. Do not rely on custom notification appearance, home widgets or checkout there.
- **Android debug** includes both local Kotlin modules. Its app sandbox is separate from Expo Go. A different installation does not automatically inherit Expo Go’s data.
- **Web** is an opt-in layout test harness. The storage, notifications, billing and device services in this harness are substitutes. There is no deployed site.

## Android debug development

Use JDK 17, Android Studio or Android command-line tools, and set `ANDROID_HOME`. The tested setup uses Android platform 37, build tools 37.0.0, NDK 27.1.12297006 and CMake. The minimum supported OS is Android 7.0 (API 24). The Play package is `com.arnapurnalabs.flow`.

```sh
npm run prebuild
npm run android
```

[Expo prebuild](https://docs.expo.dev/workflow/prebuild/) regenerates the ignored Android directory. Keep custom Android sources in [modules](modules/) and configuration in [app.json](app.json) and [plugins](plugins/). Rebuild after changing native code. The [Android plugin](plugins/withAndroid.js) removes the generated fallback to a debug key for release signing. Keep real signing material outside this repository.

To make a standalone **debug-only** APK for Android QA without a Metro connection, run these commands after prebuild.

```sh
npm run debug:apk
npm run verify:debug
```

The [helper](scripts/debug-apk.mjs) embeds unminified development JavaScript for arm64-v8a and x86_64, disables checkout configuration for that run and uses only the Gradle debug task. The result is `android/app/build/outputs/apk/debug/app-debug.apk`. The embedded preview excludes Metro’s live development socket. The [verifier](scripts/verify-debug.mjs) uses Android build tools and unzip. It checks the package, permissions, widget, development bundle, offline illustrations, fonts and 16 KB alignment. Debug builds are for fictional test data. Never upload a debug APK to Play.

## Signed APK and Android App Bundle

The [GitHub Actions workflow](.github/workflows/build.yml) runs manually on the default branch. Pushes, pull requests and merges leave it idle. It creates build artifacts only. It cannot publish to Play, create a GitHub release or deploy the verifier.

### One-time setup

In **Settings → Environments**, create [`android-release`](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments). Restrict it to `master` and consider requiring a reviewer. Add these four environment secrets using your [Android upload key](https://developer.android.com/studio/publish/app-signing). Keep the original keystore and its passwords backed up outside Git.

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 of the complete JKS or PKCS12 keystore file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Alias of the Android upload key |
| `ANDROID_KEY_PASSWORD` | Private key password. For PKCS12 this is usually the keystore password. |

With an authenticated GitHub CLI and the environment configured, this command reads the keystore locally and passes its encoding directly to GitHub. Set the other secrets in the environment settings.

```sh
openssl base64 -A -in /path/to/upload.keystore | gh secret set ANDROID_KEYSTORE_BASE64 --env android-release
```

The optional repository variable `EXPO_PUBLIC_SUPPORT_EMAIL` goes into the app. This workflow leaves checkout disabled. Keep private values out of Expo public variables.

### After approval

1. Merge the workflow into the default branch. Open **Actions → Build signed Android APK and AAB → [Run workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)**. Select `master`. The optional `version_code` overrides [app.json](app.json) for that run. Use an unused, increasing code for Play updates.
2. The first job checks both lockfiles, runs the app and verifier tests, generates Android with Expo and builds both formats. A fresh runner downloads the unsigned files by artifact ID. Only [the signing step](scripts/sign-android.sh) receives the signing credentials. It verifies both signatures against the upload certificate and checks APK alignment.
3. Download **Flow-Android-&lt;version code&gt;-&lt;attempt&gt;** from the run within 14 days. Extract it and run `sha256sum -c SHA256SUMS`. Use `Flow.apk` for direct installation and `Flow.aab` for Play review. A Play-installed app may use a different signing certificate. Use separate test devices or profiles to avoid uninstalling an existing copy with local data.

People with repository read access can [download artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts). The unsigned intermediate expires after one day. Approve the signing job within that window or rerun both jobs. The [Play checklist](docs/PLAY.md) covers the outstanding phone tests and store configuration.

## Checks

```sh
npm run check
npx expo install --check
npm run doctor
npm audit
npm --prefix verifier audit
```

`npm run check` type-checks the app and runs domain, SQLite, scheduling, widget and mocked Play tests. Node’s SQLite support can print an experimental feature warning. The purchase verifier tests run locally with synthetic tokens and an injected publisher service.

For browser walkthroughs, install Playwright Chromium and start the QA server in one terminal. The examples use a POSIX shell.

```sh
npx playwright install chromium
npm run qa:start
```

Use a second terminal for the checks. Set `FLOW_QA_ORIGIN` if Metro uses a port other than 8081.

```sh
npm run qa:layout
npm run qa:startup
FLOW_QA_WIDTH=320 FLOW_QA_HEIGHT=640 FLOW_QA_OUT=.expo/small npm run qa:layout
FLOW_QA_WIDTH=360 FLOW_QA_HEIGHT=740 FLOW_QA_OUT=.expo/compact npm run qa:layout
FLOW_QA_WIDTH=768 FLOW_QA_HEIGHT=1024 FLOW_QA_OUT=.expo/tablet npm run qa:layout
npm run qa:scale
npm run review
```

Use `npm run qa:sample` to generate a fictional backup in `.expo/qa/` for an isolated Android test install. Restoring it replaces local entries. The script does not contact a device.

The [walkthrough](tests/layout.mjs) writes phone captures to `.expo/qa/` by default. Review and copy successful 390 × 844 captures to [docs/screens/after](docs/screens/after/). The scale test uses 100 habits, 18,000 historical entries and 400 tasks. The [startup checks](tests/startup.mjs) exercise smaller viewports and delayed or missing development assets. The [report script](scripts/review.mjs) builds an offline gallery and PDF in `.expo/review` from the checked-in screenshots. Open **Try it** in the generated HTML to download a dated sample, time the first check-in and record five anonymous sessions. Save the CSV before closing the tab. The report does not transmit results.

`npm run listing` checks the included English copy, pack IDs, image dimensions, color channels, file sizes and duplicate screenshots. It writes a fresh folder under `.expo/` for manual review. The folder keeps paid copy separate from the base listing. Open `Flow-Launch.html` inside it for a printable offline checklist generated from [the Play notes](docs/PLAY.md). Checkmarks are local to your browser. Nothing is uploaded.

`npm run artwork` regenerates the app illustrations, launcher images and Play graphics from the source vectors using Playwright Chromium, rsvg-convert and ImageMagick 7. Use `npm run illustrations` to regenerate just [Mango and Meadow](scripts/illustrations.tsx). The moving hand and eyes remain independent layers. `npm run notices` rebuilds library credits from installed dependencies. To update the transitive inventory after dependency changes, pass the path to a development Android Metro bundle with `npm run notices -- path/to/index.android.bundle`. Review upstream and native license notices before distribution.

## What lives where

| Location | Responsibility |
| --- | --- |
| [app](app/) | Expo Router onboarding, Today, Habits, Tasks, Focus, Progress and settings |
| [src/domain](src/domain/) | Schedules, history, backup validation, migration, timers, alerts, rewards and the pack catalog |
| [src/store.tsx](src/store.tsx) | Commit changes before UI confirmation, settle expired phases once, update reminders and widgets |
| [src/services/records.ts](src/services/records.ts) | SQLite schema 3 in `flow.db`, ordered collections and one record per habit or list |
| [src/components](src/components/) | Mango, themed controls, scenes, virtualized lists and the visible timer clock |
| [modules/flow-timer](modules/flow-timer/) | Opt-in Android countdown notification on API 26 and later |
| [modules/flow-widget](modules/flow-widget/) | Free home widget with dated totals and timer status, without habit or task names |
| [verifier](verifier/) | Separate Google Play purchase verification and acknowledgement service |

**Local data.** Upgrades validate the old snapshot before changing the database. A check-in writes its affected habit in a transaction. For the three starter habits created by Habby with a shared placeholder date, Flow uses the earliest evidence of activity or the upgrade date. If a former counter became a check or timer, its quantities remain under **Earlier counts** in the editor and in Progress. They give no extra completions. A counter with entries keeps its unit when its target changes. Save a manual backup before changing phones, uninstalling or deleting test data. JSON backups are readable files up to 10 MiB. They exclude photos, active timers and ownership. Restoring asks before replacing local entries. Retain an independent backup of any personal photos.

**Focus and reminders.** The countdown derives from a saved deadline. Only the visible timer ticks each second. Completed time belongs to the date on which the session began. Manual check-ins and breaks add no focus minutes. Flow schedules local alerts instead of using a remote push service. Android battery settings, permission changes and force-stop can delay or cancel delivery. See the [Focus](docs/FOCUS-RESEARCH.md), [Android alerts](docs/TIMER-ALERTS-RESEARCH.md) and [widget](docs/WIDGET-RESEARCH.md) notes.

**Optional purchases.** Three one-time packs contain two backgrounds each. Free choices include Meadow, Still, Blue hour, personal photos and the earned Bloom scene. No credentials are needed to preview the app. Leave `EXPO_PUBLIC_VERIFIER_URL` unset until an HTTPS [verification service](verifier/README.md) and the Play products are configured. Confirm that the service can acknowledge payments completed while the app is closed. An offline cache keeps verified pack IDs. A confirmed revocation removes access immediately. An absent pack alone requires a second successful inventory check at least a day later. Set `EXPO_PUBLIC_SUPPORT_EMAIL` to a monitored address. Both values in [.env.example](.env.example) are public. Never put a service key or a Play receipt into an Expo environment variable.

## Release status

Android debug and layout testing only. The [privacy policy draft](docs/privacy.html) needs the operator’s real contact and retention details. Follow the [Play checklist](docs/PLAY.md) for merchant setup, license tests, Data safety and physical-device checks. Release builds, signing and publication remain on hold pending owner approval.
