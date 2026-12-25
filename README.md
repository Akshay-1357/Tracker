# FORM — Fitness Journal

A minimal, mobile-first web app for tracking a lean bulk: gym workouts, nutrition, body measurements, and running. Built to be opened, updated in under two minutes, and closed.

## Features

- **Today** — today's weight, workout status, calorie/protein/water/sleep progress, and a 7-day weight trend, with one-tap quick-add buttons.
- **Workout** - follow Push 1 → Pull 1 → Legs 1 → Push 2 → Pull 2 → Legs 2. Thursday and Sunday are optional rest days. Only finishing a workout advances the rotation. Choose a different session from the workout name if you start mid-cycle. The latest finished workout by date determines what comes next.
- **Logging** — enter kg and reps in exercise cards or switch to Table in Workout → Log. Previous sets and targets use the same workout variant. Use **Sets & range** to adjust planned sets and rep ranges. Partial sets autosave. When correcting a finished workout, tap **Save changes** to update its record. Workout → History contains the calendar and recent sessions. The rest timer runs for 60, 90, 120 or 180 seconds.
- **Progress** — body tab (weight chart, 7-day average, measurements, photo comparison) and strength tab (charts for planned and logged exercises, including custom lifts).
- **Nutrition** — save meals and add them to today with one tap. Track calories, protein, water, fiber, sleep and manual steps over 7 or 30 days. Missing values are excluded from averages. Older records may contain zeroes for fields left blank by the previous app.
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
