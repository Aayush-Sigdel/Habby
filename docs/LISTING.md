# Flow on Google Play

English draft for `com.pyritestudio.flow` · Suggested category **Productivity** · Free with paid background packs · No ads

The listing script includes the fourth block at the end of the public description and exports the one-time products in `products/`. Check each translation against [Play’s listing limits](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en) and complete the [launch checklist](PLAY.md) before submission.

## App name · 28 of 30 characters

```text
Flow – Habits, Tasks & Focus
```

## Short description · 75 of 80 characters

```text
Plan your day with flexible habits, pinned tasks and an offline focus timer
```

## Full description · up to 4,000 characters

```text
Want to read three days a week without picking the days in advance? Set a weekly goal in Flow and check in on any three days from Monday to Sunday. Prefer a weekday routine? Choose Monday through Friday and keep your streak over the weekend.

See what’s due today
Check off a habit, count pages or start a timer. Pin a task list to see open tasks alongside your habits. Future tasks stay in the list until they’re due. Set a one-time task reminder or repeat it daily until the task is done. Use the optional home screen widget to see your daily habit total and timer status without showing habit names.

Make time to focus
Choose how long to work and when to take a break. Use a built-in background or pick a photo of your own. Turn on a timer alert if you’d like a nudge when the session ends. Finish a focus session to light up a sun for that day. A missed day leaves earlier suns in place.

Look back and adjust
Open Progress to see scheduled habits and focus time by day, week or month. Forgot to check in yesterday? Tap the date to correct it.

Keep your entries on your device
Habits, task lists, notes and focus sessions work offline. All tracking tools are free. There are no ads or subscriptions, and you don’t need a Flow account. Save a manual backup in Settings before switching phones.

Optional paid backgrounds
Preview 30 focus timer scenes across six packs. Try a night sky in Midnight, a warm landscape in Nature or pixel art with optional motion in Pixel Worlds. Each of these packs includes two scenes.

Explore Japanese landscapes in Floating World, painterly landscapes in Painted Light or birds and flowers in Wings & Petals. Each of these packs includes eight still scenes. Buy any pack once through Google Play to keep using all its scenes.
```

### Final paragraph for the public release

```text
Go online to buy packs or restore them with the same Google Play account. If you leave Flow while a payment is pending, reopen it online as soon as Google Play confirms payment to unlock your pack.
```

## One-time products

Run `npm run listing` to generate both files from the [catalog](../src/domain/catalog.ts) in a fresh `.expo/listing-*/products/` directory.

- **one-time-products.txt** lists each name, product ID and description on separate lines for copying into Play Console. The last two lines of each entry give the base price and included scenes for review. Copy only the description into the description field.
- **price-sheet.csv** is a worksheet for **manual entry only**. Do not upload it. Review the USD base prices below and confirm regional prices in Console. Only Google Play supplies the localized checkout price.

| Product ID | Name | Scenes | Base USD |
| --- | --- | ---: | ---: |
| `flow_midnight` | Midnight | 2 | $0.99 |
| `flow_nature` | Nature | 2 | $0.99 |
| `flow_pixel_worlds` | Pixel Worlds | 2 | $1.49 |
| `flow_floating_world` | Floating World | 8 | $1.99 |
| `flow_painted_light` | Painted Light | 8 | $1.99 |
| `flow_wings_petals` | Wings & Petals | 8 | $1.99 |

## Artwork and screenshots

Follow [Google Play’s preview asset specifications](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en). Check the final art in `docs/store/` against the approved Android version.

- Use a **512 × 512** 32-bit PNG icon with alpha, up to 1,024 KB. Supply a **1,024 × 500** feature graphic as JPEG or 24-bit PNG without alpha.
- Supply **2 to 8** phone screenshots. Aim for at least four portrait captures at **1,080 × 1,920**, each a JPEG or 24-bit PNG without alpha, up to 8 MB. Use fictional entries and hide debug controls, personal details and notifications.
- The [phone captures](store/screens/) come from the Android debug app with fictional entries. They show **Today** with a check-in and a pinned task, a flexible goal in **Habits**, **Focus** with Meadow and weekly suns, **Progress** for the week, **Tasks**, the monthly calendar and the skippable welcome page. The earlier [Backgrounds capture](screens/android/backgrounds-before-art.png) predates the art packs and is excluded from the listing. Check paid pack labels against Play checkout before publication.
- Run `npm run listing` for a validated local copy. Compare it to the approved build before upload. The [earlier app](screens/before/) and [layout tests](screens/after/) are for design review only.
