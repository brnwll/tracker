# Tracker

A small personal daily tracker PWA. It has one row per day with target weight, weight, calories, carbs and protein (each chained to its goal), habit columns with streak chains, and a weight chart with calorie bars.

Data is stored only on the device (localStorage). Nothing is sent anywhere, and the repo holds no data.

## Use
- **Long-press a habit cell** to mark it Hit, Miss, Skip or Clear.
- **Long-press a weight, calories, carbs or protein cell** to enter or edit it.
- Past days you didn't touch count as skips. Only a Miss breaks a chain.

## Settings
These are at the top of `app.js` (`CONFIG`): start date, starting target, goal weight and goal date, the column order (`COLUMNS`), and the red cutoffs for calories, carbs and protein. The target falls in a straight line from the start to the goal date, where the rows end and the goal row is highlighted.

## Deploy (GitHub Pages)
1. Push these files to the root of the `tracker` repo.
2. Go to Settings → Pages → Deploy from branch → `main` / root.
3. On iPhone, open `https://<user>.github.io/tracker/` in Safari, then Share → Add to Home Screen.

With each release, bump `APP_VERSION` and `APP_DATE` at the top of `app.js` and `VERSION` in `sw.js`. The app always fetches the newest files when it opens and falls back to its saved copy offline. Long-press **DATE** in the app to see the version and check for updates.

## Preview another day
Add `?today=YYYY-MM-DD` to the URL, e.g. `.../tracker/?today=2027-01-02`. This is for testing only. Entries you make are real and saved.

Font: Barlow Condensed (SIL Open Font License, see `fonts/OFL-LICENSE.txt`).
