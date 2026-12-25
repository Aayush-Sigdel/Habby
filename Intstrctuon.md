# Flow · Owner checklist for Google Play

**Android · `com.pyritestudio.flow` · Free app · No ads · Six optional one-time purchases**

You reported mobile testing complete. The app includes 30 paid backgrounds, including 24 new [museum artworks](https://github.com/Aayush-Sigdel/Habby/blob/master/docs/ART_SOURCES.md). See [all 24 previews](https://github.com/Aayush-Sigdel/Habby/blob/master/docs/art-packs.jpg). Google Play product activation, license testing and release approval are separate steps. Pushing changes does not run a release build or publish anything.

## 1. Set up the store and payouts

- [ ] Open [Google Play Console](https://play.google.com/console). Complete developer identity and any device verification requested on the dashboard. Set up the payments profile, bank and tax details and confirm [merchant eligibility](https://support.google.com/googleplay/android-developer/answer/9306917?hl=en) for your country.
- [ ] Create Flow as an **app**, select **Free**, and choose your launch countries. Verify that the first bundle belongs to **`com.pyritestudio.flow`**. Keep this package name for future uploads. Enable Play App Signing during first upload.
- [ ] Choose a monitored support address. In [GitHub Actions repository variables](https://github.com/Aayush-Sigdel/Habby/settings/variables/actions), set `EXPO_PUBLIC_SUPPORT_EMAIL` to that address. Use it in the Play listing and policy too.
- [ ] Keep the Android upload key and its password backed up separately in private storage. The four signing secrets are already in the GitHub `android-release` environment. Leave them in place.

## 2. Connect purchases to this app

1. Find the **licensing public key** for Flow in Play Console. Look under the app’s monetization setup or search for licensing. Copy the entire Base64 RSA public key. [Google's licensing guide](https://developer.android.com/google/play/licensing/setting-up) explains where it comes from.
2. If Play requires a billing-enabled bundle to unlock the key or product setup, use the **internal-setup** option in step 5 only when you approve that build. Upload its signed `Flow.aab` to internal testing and return here. Skip that build if setup is already available. **Never promote internal-setup** because it disables checkout.
3. Set the [GitHub repository variable](https://github.com/Aayush-Sigdel/Habby/settings/variables/actions) `EXPO_PUBLIC_PLAY_LICENSE_KEY` to the public key. Leave `EXPO_PUBLIC_VERIFIER_URL` unset. Flow verifies receipts on Android in this mode. You can use it without running a server. A change to either variable takes effect on the next build.
4. Keep private signing files, passwords and service account credentials out of all `EXPO_PUBLIC_*` variables. These values ship in the app.

## 3. Create all six products

Open **Monetize with Play → Products → One-time products**. Use the exact IDs below. For each, create one permanent **Buy** option, allow one unit, and leave rentals, preorders and subscriptions off. Flow treats each purchase as non-consumable and unlocks the entire pack. Set each USD price, review local conversions and taxes, select regions, save and **activate** each option. [Google’s product guide](https://support.google.com/googleplay/android-developer/answer/16430488?hl=en) explains activation and availability.

| Product ID | Name | Scenes | Base USD |
| --- | --- | ---: | ---: |
| `flow_midnight` | Midnight | 2 | $0.99 |
| `flow_nature` | Nature | 2 | $0.99 |
| `flow_pixel_worlds` | Pixel Worlds | 2 | $1.49 |
| `flow_floating_world` | Floating World | 8 | $1.99 |
| `flow_painted_light` | Painted Light | 8 | $1.99 |
| `flow_wings_petals` | Wings & Petals | 8 | $1.99 |

The table sets the launch targets. **Enter them in Play Console** to make them live. Google Play supplies all localized checkout prices. The Play assets ZIP includes product descriptions in `products/one-time-products.txt` and a worksheet in `products/price-sheet.csv` for manual entry. You can regenerate both from the repository with `npm run listing`. The CSV is for reference only.

## 4. Finish the public listing

- [ ] Fill in the publisher name, effective date, support email and email retention period in [docs/privacy.html](https://github.com/Aayush-Sigdel/Habby/blob/master/docs/privacy.html). Remove the draft notice, confirm the text matches your practices, and publish the finished HTML at a public HTTPS URL. Check that the page opens without signing in, then give that URL to Play.
- [ ] Use the English text, icon, feature graphic and phone screenshots from the Play assets ZIP. Review the listing against your signed build. [Listing details](https://github.com/Aayush-Sigdel/Habby/blob/master/docs/LISTING.md) include the purchase disclosure.
- [ ] Finish **App content** and **Data safety**, including ratings, audience, ads, purchases, financial features and health questions. Review Google Play Billing data handling, automatic purchase checks and the privacy policy. Use the [detailed checklist](https://github.com/Aayush-Sigdel/Habby/blob/master/docs/PLAY.md) for each declaration.
- [ ] Provide review instructions. Choose **Explore first → Focus → Timer backgrounds** to preview the packs without an account. Explain what requires purchase and provide any additional reviewer access Google requests.

## 5. Build and upload only when you approve

1. Open [Build signed Android APK and AAB](https://github.com/Aayush-Sigdel/Habby/actions/workflows/build.yml), select **Run workflow** on `master`, and choose the distribution.
2. Choose **paid** for the real internal test and production candidate. Use **internal-setup** only for the first-upload case in step 2. Use a new integer version code greater than all previous Play uploads. For a new app, use `1` for the first bundle and `2` if a setup bundle already used `1`.
3. Download the signed `Flow-Android-paid-<version>-<attempt>` artifact (or the matching setup artifact during setup). Extract it and check `SHA256SUMS`. Upload **Flow.aab** to Play’s internal track. Keep `Flow.apk` for direct installation. Ignore unsigned intermediate files. GitHub does not upload to Play.

## 6. Verify billing and submit

- [ ] Add [license testers](https://developer.android.com/google/play/billing/test) and grant them internal-track access. Install from Google Play with that account. Check for a Google test payment method before confirming. Expo Go and setup builds allow previews only.
- [ ] Verify all six localized prices and pack contents. Check successful purchase, cancellation, pending payment, offline access, same-account restore and refund with revocation. Confirm only the purchased pack unlocks. Reopen Flow online after delayed payment so the device can acknowledge it. Review the pre-launch report.
- [ ] If you have a [personal developer account created after 13 November 2023](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en), complete the required closed test with at least 12 continuously opted-in testers for 14 days before applying for production access. Follow your dashboard. Internal testing and personal device testing do not satisfy this requirement.
- [ ] Once Play grants production access and you approve release, promote the tested **paid** bundle, check countries and release notes, and submit for review. Monitor purchases, crashes and support mail after launch.
