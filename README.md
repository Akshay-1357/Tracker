# FORM — Fitness Journal

A minimal, mobile-first web app for tracking a lean bulk: gym workouts, nutrition, body measurements, and running. Built to be opened, updated in under two minutes, and closed.

## Features

- **Today** — today's weight, workout status, step count, calorie/protein/water/sleep progress, and a 7-day weight trend, with one-tap quick-add buttons.
- **Workout** - follow Push 1 → Pull 1 → Legs 1 → Push 2 → Pull 2 → Legs 2. Thursday and Sunday are optional rest days. Only finishing a workout advances the rotation. Choose a different session from the workout name if you start mid-cycle. The latest finished workout by date determines what comes next.
- **Logging** — enter kg and reps in exercise cards or switch to Table in Workout → Log. Previous sets and targets use the same workout variant. Use **Sets & range** to adjust planned sets and rep ranges. Partial sets autosave. When correcting a finished workout, tap **Save changes** to update its record. Workout → History contains the calendar and recent sessions. The rest timer runs for 60, 90, 120 or 180 seconds.
- **Progress** — body tab (weight chart, 7-day average, measurements, photo comparison) and strength tab (charts for planned and logged exercises, including custom lifts).
- **Nutrition** — save meals and add them to today with one tap. Track calories, protein, water, fiber, sleep and manual steps over 7 or 30 days. Missing values are excluded from averages. Older records may contain zeroes for fields left blank by the previous app.
- **Steps** — set a daily goal, log or correct a daily total, and view 7- or 30-day history. Steps, Today, and Nutrition use the same daily record, including steps entered before this tab was added. Missing days are excluded from the average. A saved zero counts as a logged day.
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

The PWA continues to deploy through Vercel. When adding Capacitor, stage the web assets into a dedicated output directory and point Capacitor's `webDir` there. Copy only the app assets and bundle any JavaScript dependencies locally for the APK. Let Gradle build a debug APK in the Codespace after installing a compatible JDK and Android SDK, or build through Android Studio locally. Test the sensor on a physical device. A bundled APK runs independently of Vercel and receives web UI updates through a new APK build. PWA and APK data live in separate stores. Use the JSON backup for manual transfer.

### Step tracking design

- The shared UI reads one count per local date from the existing daily journal. The existing steps goal, Nutrition history, and JSON backups already use this data. The PWA supports manual logging today.
- Add an app-local Capacitor plugin for Android. It should report sensor availability, permission, and tracking state, and expose Start, Pause, Resume, and Stop. The native service owns that state, so the same controls can work from its Android notification while the WebView is closed or suspended.
- Use a user-started health foreground service and request Android's activity recognition permission where required. Prefer timestamped `TYPE_STEP_DETECTOR` events so the service can accept steps only inside active intervals. Apply Pause at the time the service processes the command and keep paused intervals out of the daily totals. If testing a cumulative `TYPE_STEP_COUNTER` fallback, take a fresh baseline after each Start or Resume and discard deltas whose interval crosses a pause or reboot. Evaluate the boundary losses on the target phone before enabling that fallback. Keep manual logging available when permission or a suitable sensor is missing.
- Persist native daily counts and tracking state in Android storage. On app launch or resume, reconcile durable native totals into the journal by local date using a source identity and per-date checkpoint. Save each updated journal total with its checkpoint so rereading the same native snapshot cannot add steps twice. Manual edits set the current daily total and capture the latest native checkpoint. Later native increments add to that corrected total. Treat imported totals as the new journal baseline and rebase against the device's current native snapshot during restore.
- Test walking, pausing before a bus ride, resuming, locking the screen, returning to the app, crossing midnight, sensor resets, and permission denial on the target phone. Automatic capture and notification controls are a future Android milestone.

[GitHub Codespaces source control](https://docs.github.com/en/codespaces/developing-in-a-codespace/using-source-control-in-your-codespace) · [Capacitor installation](https://capacitorjs.com/docs/getting-started) · [Android motion sensors](https://developer.android.com/develop/sensors-and-location/sensors/sensors_motion) · [Android foreground service types](https://developer.android.com/develop/background-work/services/fgs/service-types) · [Vercel Git deployments](https://vercel.com/docs/git)
