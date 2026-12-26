# FORM — Fitness Journal

A minimal, mobile-first web app for tracking a lean bulk: gym workouts, nutrition, body measurements, and running. Built to be opened, updated in under two minutes, and closed.

## Features

- **Today** — today's weight, workout status, step count, calorie/protein/water/sleep progress, and a 7-day weight trend, with one-tap quick-add buttons.
- **Workout** - follow Push 1 → Pull 1 → Legs 1 → Push 2 → Pull 2 → Legs 2. Thursday and Sunday are optional rest days. Only finishing a workout advances the rotation. Choose a different session from the workout name if you start mid-cycle. The latest finished workout by date determines what comes next.
- **Logging** — enter kg and reps in exercise cards or switch to Table in Workout → Log. Previous sets and targets use the same workout variant. Use **Sets & range** to adjust planned sets and rep ranges. Partial sets autosave. When correcting a finished workout, tap **Save changes** to update its record. Workout → History contains the calendar and recent sessions. The rest timer runs for 60, 90, 120 or 180 seconds.
- **Progress** — body tab (weight chart, 7-day average, measurements, photo comparison) and strength tab (charts for planned and logged exercises, including custom lifts).
- **Nutrition** — save meals and add them to today with one tap. Track calories, protein, water, fiber, sleep and manual steps over 7 or 30 days. Missing values are excluded from averages. Older records may contain zeroes for fields left blank by the previous app.
- **Steps** — set a daily goal and view 7- or 30-day history. Log or correct daily totals in the PWA. The Android app counts automatically with Pause and Resume. Steps, Today, and Nutrition use the same daily record, including steps entered before this tab was added. Missing days are excluded from the average.
- **Running** — distance, time, pace (auto-calculated), walk breaks, difficulty, and notes, with a distance trend chart.
- **Monthly check-in** — every four weeks, log weight, measurements, three progress photos, biggest improvement, weakest area, and next month's goal.
- **Editable workout plans** — add or remove exercises from any day, and choose which day(s) a new exercise belongs to.
- **Dark mode** — system, light, or dark, toggle in the top bar.
- **Works offline, installs like an app** — PWA with a service worker and home screen icon.

## Data storage

All data is stored locally on your device using **IndexedDB** — nothing is sent to a server, and no account or login is required. Data does **not** sync across devices; if you use the app on two phones, they'll have independent data. Use **More → Settings → Export JSON** periodically to download a backup. It includes photos, settings, workouts, unfinished sets and meals. Store it privately. **Import backup** validates the file and asks before replacing all current records. Excel is a report and cannot be restored. Excel export needs the external spreadsheet library to load online.

## Running it locally

Just open `index.html` in a browser. No build step, no dependencies to install.

For the offline/installable features (service worker, "Add to Home Screen") to work properly, the app needs to be served over HTTP(S) rather than opened directly as a file — see deployment below.

## Deploying (free)

**Netlify Drop** (easiest):
1. Go to [app.netlify.com/drop](https://app.netlify.com/drop).
2. Drag this whole folder onto the page.
3. You'll get a live HTTPS URL immediately — no account required to try it, but create a free account if you want the URL to stay stable so you can redeploy updates later.

**Alternatives:** GitHub Pages or Vercel work the same way — upload this folder and point the host at `index.html`.

## Installing on your phone

1. Open your deployed URL in Safari (iOS) or Chrome (Android).
2. **iOS:** tap Share → Add to Home Screen.
3. **Android:** tap the menu (⋮) → Add to Home screen / Install app.
4. The app opens full-screen with its own icon, no browser bar.

If you redeploy an update, remove the home screen icon and re-add it to pick up any icon or name changes (the OS caches those at install time).

## File structure

```
index.html      app shell, styles, storage, and core screens
rotation.js     PPL plan, next workout and mobile set logging
journal.js      calendar, drafts, timer, history, meals, editing, and backups
steps.js        step entry, goals, and daily history
manifest.json   PWA metadata (name, icons, theme color)
sw.js           service worker for offline caching
form-192.png    home screen icon (small)
form-512.png    home screen icon (large)
```

## Customizing

- **Daily targets** appear in More → Settings. Steps and fiber targets are optional.
- **Workout plans**: More → Exercise plans, or add exercises on the fly from the Workout tab.
- **Tracked lifts** appear automatically when added to a plan or logged.
- **Colors**: edit the CSS custom properties (`--bg`, `--accent`, etc.) at the top of `index.html`.

For a new offline release, bump the cache version in `sw.js` whenever the app shell changes. Reopen the app online to fetch the update, then reload. Keep the same site address and browser profile to access existing records.

## Steps on Android

### Repository and builds

Use one repository and one Codespace. Develop Android integration on a temporary branch such as `android-step-tracking`, then merge it once the PWA and APK pass testing. If Vercel uses `main` for production, use the branch preview to test the PWA. Keep the shared web app in a single source tree and the Capacitor Android project under `android/`.

The PWA continues to deploy through Vercel. Capacitor's `webDir` is `android-web/`. The build script stages the shared FORM files and bundles the spreadsheet library locally. A bundled APK runs independently of Vercel and receives web UI updates through a new APK build. PWA and APK data live in separate stores.

### Build a debug APK

Install Node.js 22 or newer, a JDK 21, and the Android SDK with Android 36 and Build Tools 35.0.0. In a Codespace, set `ANDROID_HOME` to the SDK directory and use the terminal. Locally, Android Studio can manage the SDK and deploy to a connected phone.

```sh
npm ci
npm run android:sync
cd android
./gradlew assembleDebug
```

On Windows run `.\gradlew.bat assembleDebug`. The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. From the repository root, `npm run android:open` opens the project in Android Studio.

### Step tracking design

- The shared UI reads one count per local date from the existing daily journal. The existing steps goal, Nutrition history, and JSON backups already use this data. The PWA supports manual logging today.
- The Android foreground service starts counting automatically after Physical activity permission is granted. The Steps screen offers Pause and Resume. When notification permission is granted, these actions also appear in the tracking notification.
- Pause saves the paused state and unregisters the step detector. Resume starts a fresh timestamp window, so queued events from before Resume are discarded. FORM preserves Pause across app restarts and reboots. If tracking was active, FORM tries to restart after boot and on the next app launch. A force-stop requires reopening FORM. Tracking requires a compatible Android step detector.
- Android persists cumulative native counts per local date. FORM reconciles native totals into the journal by source and date, saving the journal and checkpoint together so rereading a snapshot cannot add steps twice. Android counts are read-only in the Steps screen. Restoring a backup rebases the journal on this phone's current native counts.
- On a physical phone, grant permissions, walk, pause and walk again, then resume and lock the screen. Reopen FORM and verify that the total excludes the paused walk. Also test the notification actions, midnight rollover, and rebooting while tracking and while paused. Delivery while the screen is off depends on the phone's sensor and power management.

[GitHub Codespaces source control](https://docs.github.com/en/codespaces/developing-in-a-codespace/using-source-control-in-your-codespace) · [Capacitor installation](https://capacitorjs.com/docs/getting-started) · [Android motion sensors](https://developer.android.com/develop/sensors-and-location/sensors/sensors_motion) · [Android foreground service types](https://developer.android.com/develop/background-work/services/fgs/service-types) · [Vercel Git deployments](https://vercel.com/docs/git)
