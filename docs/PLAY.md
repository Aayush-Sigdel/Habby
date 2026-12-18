# Flow · Google Play launch checklist

**Unreleased · Debug only · 18 December 2026.** The owner must approve any release build, signing, upload or rollout, including test tracks. Console access, merchant eligibility and hosting remain unverified.

[Android configuration](../app.json) · `com.arnapurnalabs.flow` · version `1.0.0` · version code `1`

## 1. Confirm the personal account

- [ ] Verify the owner’s [identity and contact details](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en), payments profile and regional trader declarations. Check [registration](https://support.google.com/googleplay/android-developer/answer/16984799?hl=en) of the exact package name in Play Console. Package names are permanent.
- [ ] Check the Dashboard and confirm the **account creation date**, currently unknown. Complete [device verification](https://support.google.com/googleplay/android-developer/answer/14316361?hl=en) if prompted, using the owner’s Play Console app on a physical, unrooted device running Android 10 or later.
- [ ] For accounts created **after 13 November 2023**, run a [closed test](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en). Keep at least **12 testers** continuously opted in for the **14 days** immediately before applying for production access. Internal testing does not count. Report participation, feedback, fixes and readiness on the Dashboard. Await approval. For earlier accounts, follow the requirements shown in Console.
- [ ] Before selling packs, confirm [merchant eligibility](https://support.google.com/googleplay/android-developer/answer/9306917?hl=en), payouts, tax details and countries. Confirm the owner accepts Google’s [public display of their full address](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) when monetizing.

## 2. Prepare the listing and App content

- [ ] [Set up](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en) Flow as a free app. Confirm regions and [listing assets](LISTING.md). Match `EXPO_PUBLIC_SUPPORT_EMAIL` to the monitored listing email. Test **Settings → Contact**, which points to the listing if unset.
- [ ] Finalize the [policy](privacy.html) with developer, contact and retention details. Replace the draft notice with an effective date. Align the [in-app policy](../src/domain/info.ts) with actual behavior, including automatic checks. Host approved HTML at a [public, read-only HTTPS URL](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) without geographic restrictions. Test signed out and enter it in Console.
- [ ] Under [App content](https://support.google.com/googleplay/android-developer/answer/9859455?hl=en), confirm no ads or advertising ID use. Complete IARC ratings, disclose any purchases and choose the intended age groups. Review Families rules if children are included.
- [ ] Complete [Financial features](https://support.google.com/googleplay/android-developer/answer/13849271?hl=en) and [Health apps](https://support.google.com/googleplay/android-developer/answer/14738291?hl=en). Evaluate the [water, walking, stretching and meditation templates](../src/components/habitIcons.ts) against health categories and [account eligibility](https://support.google.com/googleplay/android-developer/answer/13634885?hl=en).
- [ ] Verify [reviewer access](https://support.google.com/googleplay/android-developer/answer/15748846). Choose **Explore first** without signing in, then **Settings → Backgrounds** to preview any scene. Explain paid restrictions and supply any additional access needed for free review.

## 3. Choose the purchase configuration

For previews only, leave `EXPO_PUBLIC_VERIFIER_URL` unset and omit sales copy. Both [environment values](../.env.example) are public. Keep credentials on the server.

**If selling packs**

- [ ] Configure one permanent **Buy** option per [one-time product](https://support.google.com/googleplay/android-developer/answer/16430488?hl=en) with the [three exact IDs](LISTING.md#one-time-products), approved prices and regions. Disable multi-quantity and keep packs non-consumable.
- [ ] Follow the [verifier setup](../verifier/README.md). Set `EXPO_PUBLIC_VERIFIER_URL` to the HTTPS origin without a path. Check `/health` for reachability and `/verify` with Play test receipts.
- [ ] Configure [purchase notifications](https://developer.android.com/google/play/billing/rtdn-reference) for the verifier. A purchase completed while the app is closed must be acknowledged in time. Confirm authenticated delivery, temporary failure retries and [Pub/Sub retention](https://docs.cloud.google.com/pubsub/docs/subscription-properties) against your privacy commitments. This channel is separate from local habit and timer reminders on the phone.
- [ ] Run the [purchase checks](../verifier/README.md#live-qa-before-launch) with [license testers](https://developer.android.com/google/play/billing/test). Confirm packs stay locked while payment is pending and can be restored after a lost response. Check [acknowledgement](https://developer.android.com/google/play/billing/integrate) within three minutes of completed test purchases and three days in production.

## 4. Complete Data safety

Use [Google’s definitions](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) before closed, open or production distribution. Internal-only testing is exempt. One form covers all distributed versions and regions. Verify answers against the actual deployment.

- [ ] Exclude **on-device processing** of entries, reminders, preferences and photos from collection. Review [calendar drafts and readable JSON exports](../src/services/device.ts) and [email support](../app/contact.tsx) separately. Check for off-device collection. Exempt user-initiated sharing only where the user reasonably expects the transfer.
- [ ] With verification enabled, declare **Financial info → Purchase history** as collected for app functionality. [Flow](../src/services/play.ts) sends the pack ID and token to verify ownership. Play handles card details directly. Mark collection optional only if everyone can avoid it. Disclose even ephemeral processing. Use that label only for data held in memory just long enough to serve the request.
- [ ] Include any retained messages in the purchase data review. Verify the retention of the topic, subscriptions, retry queues and logs before making claims about ephemeral processing.
- [ ] Inspect **automatic traffic**. With a verifier configured, [opening or resuming Flow](../src/services/purchases.tsx) can trigger Play queries and a server health check even for non-buyers. Audit [request logs](https://docs.cloud.google.com/run/docs/logging), IP use, timestamps and [SDK behavior](https://developer.android.com/guide/practices/sdk-best-practices). Declare identifiers, diagnostics or inferred location according to actual use. Retained logs cannot qualify as ephemeral.
- [ ] Review **sharing** by recipient and purpose. Exempt service providers only for processing on the developer’s behalf. Verify encryption in transit across all collected data. An unset verifier alone does not establish zero collection.
- [ ] Answer the [deletion questions](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en). Flow has no account creation, so no account-deletion URL is required. **Settings → Clear local data** leaves external files, Play records and cached pack ownership. Claim remote deletion only if a working process covers the declared data.

## 5. Current implementation checks

- The SDK 58 Android project compiles against API 37, targets 36 and starts at 24. Its merged debug manifest reports Billing Library 9.1.0 through Expo IAP 6.7.4 and OpenIAP 4.4.2. Console validation of the eventual signed artifact is still required.
- Local alerts use notification permission. The countdown card uses the system chronometer on Android 8 and later. Habit and repeating task reminders cover up to 30 days and refresh on use. Delivery can be delayed. The app requests no exact alarm access, foreground service or background polling. [Timer design](TIMER-ALERTS-RESEARCH.md).
- The optional [home screen widget](WIDGET-RESEARCH.md) displays dated habit totals and timer state through the launcher. Its receiver is non-exported. Review the expected user-initiated display in Data safety. The private widget snapshot has no habit names, notes, photos or identifiers.
- The Android plugin disables Firebase Messaging auto-initialization and analytics collection. The app requests no remote push tokens. Recheck SDK network traffic on a representative Play-installed build with the final configuration.
- [ ] **Check Android 16 startup on a physical phone.** The [debug emulator run](QA.md#android-16-at-200-text) logged both startup and input timeouts. Test a fresh install and an update, online and offline. Measure the time to a usable first screen, try the first tap immediately and investigate any stalls before launch.
- [ ] Test opt-in, denied and muted alerts, lock screen privacy, time changes, restart, backup restore, first widget placement and launcher removal on at least two different Android vendor builds. Include large fonts, TalkBack and reduced motion.

## 6. After explicit owner approval only

- [ ] Confirm [Play App Signing](https://developer.android.com/studio/publish/app-signing), a protected upload key and an unused version code that increases with updates. Exclude debug keys and tooling.
- [ ] Inspect the signed Android App Bundle for [API 36 or higher](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en), [16 KB support](https://developer.android.com/guide/practices/page-sizes), a [supported Billing Library](https://developer.android.com/google/play/billing/deprecation-faq), and merged permissions. Recheck the merged permissions against the blocked list in `app.json`. Expo’s Metro-connected debug manifest may request an overlay. A distributed app must not depend on it.
- [ ] Start on the internal test track. Check offline use, reminders, timer recovery, backup and deletion on Android. Review Play’s pre-launch report, fix issues and complete any required closed test before production.
- [ ] On a Play-installed, optimized build, check the [Expo enum rules](../plugins/flow-enums.pro) with SQLite startup, check-in, undo, reopening saved entries and haptic feedback. Check the device log for conversion failures.
- [ ] Confirm the owner’s approval for the exact version and countries before [first publication](https://support.google.com/googleplay/android-developer/answer/9859348?hl=en). [Percentage rollouts](https://support.google.com/googleplay/android-developer/answer/6346149?hl=en) are available for updates only.
