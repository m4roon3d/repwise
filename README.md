# Repwise — Personal BYOK AI Workout Coach (PWA)

<p align="center"><img src="branding/repwise-lockup.png" alt="Repwise" width="520" /></p>

A zero-backend, personal-use Progressive Web App (Vite + React) powered by your own **Gemini API key**.

## Training styles: gym, calisthenics, yoga, cardio
- Pick any mix; the week is laid out automatically (strength days get at least half, yoga/cardio sit between them).
- **Calisthenics** days use bodyweight exercises only; **yoga** days are a standing-to-floor flow of timed holds (+5 s a week); **cardio** days are a main session in minutes that progresses steady → longer → intervals → longest, with a short cool-down.
- 99 exercises in total, all with real start/finish photos; holds and minutes can be logged, with next-time suggestions.

## Health tab (blood reports)
- Upload a photo or PDF (Gemini reads the values; only numbers are kept) or type values in. Full report history with per-marker trends and "since last report" comparisons.
- **AI analysis** (Gemini key): plain-language summary, what each flagged marker means, how it should change training, practical food/sleep/activity tips, and questions for your doctor. Offline, the app still flags out-of-range values and shows built-in tips.
- **Shapes your routine:** high sugar, cholesterol or blood pressure add a cardio finisher to every session; low haemoglobin/iron, thyroid or inflammation markers cap effort; the AI's training suggestions feed the next plan. "Why this plan" says which result changed what.

## Guided setup & health-aware planning
- **Guided first-run setup:** name, training basics, a 7-question health check based on the PAR-Q+, injuries for 8 body areas (fine / old / sore now), then optional extras. Everything stays editable on the Coach tab, with a completeness bar.
- **Health-aware plans:** conditions (blood pressure, heart, diabetes, asthma, osteoporosis, arthritis, thyroid), beta-blockers, and pregnancy/postpartum stages cap effort, remove unsuitable exercises and add safety notes. Gemini plans are clamped to the same limits.
- **Fitness baseline:** push-ups, 30-second chair stand, plank, plus overhead-reach and squat-depth checks. Results set the starting effort; a retest prompt appears after each block, with your change since last time.
- **Blood report:** upload a photo or PDF (Gemini reads the values; only the numbers are kept) or type values in. 13 common markers are checked against typical ranges with plain-language notes. Not a diagnosis.
- **Why this plan:** every plan explains its schedule, goal focus, starting effort, what was left out and why, health and blood-report considerations, with one-tap follow-up questions to the coach.
- **Two people, one phone:** switch person from the header. Each person has their own profile, plans, logs and chat; the API key is shared by the device.

## Training log, progression and Ask Your Coach
- **68-exercise library:** now covers arms (curls, pushdowns), calves, push-ups, pull-ups, planks, hip thrusts, single-leg work and more hip/spine mobility, across all three equipment tiers.
- **Workout logging:** log weight and reps per set on any exercise card. Weights are stored in kg and shown in your unit; logs are included in backups.
- **Auto-progression (works offline):** double progression. Hit the top of the rep range on every set and the app suggests the next weight; fall well short or log a very hard session and it suggests backing off. Gemini plan generation also sees your recent logs.
- **Ask Your Coach (needs a Gemini key):** free-form questions grounded in your profile, plan and logs. Chat history is kept on the device.
- **Form coaching:** a *Form help* button on every exercise opens the coach focused on that lift, and you can attach up to 3 photos for a form check. Photos are resized in the browser, sent to Gemini with your question and never stored.

## Design
Repwise follows Material 3: Roboto type, colour roles generated from Repwise green, filled cards, pill buttons, a top app bar titled per page, a five-tab navigation bar on phones (Exercises sits in the top bar), a navigation drawer on desktop, and a "Start workout" button that opens the next exercise to log. A soft gym photo sits behind the top of each page and fades into the surface. The repwise wordmark stays as the brand mark.

## Nutrition
**Health → Nutrition** builds daily targets from your weight, height, age, goal, training days, health conditions, pregnancy and latest blood report: calories (more on training days, fewer on rest days), protein, carbs, fat, fibre, and limits for sugar, saturated fat and sodium. A raised kidney marker keeps protein moderate; high cholesterol, triglycerides or blood sugar tighten the matching limits. Each adjustment is explained on screen.

- **Diet profile** (set in guided setup, the Coach form or Diet settings): diet type, allergies, meals a day, foods you don't eat, favourite cuisines.
- **Weekly meal plan** (needs a Gemini key): seven days of meals built to those targets, with training days marked, tips and a shopping list. Meals that may clash with your diet or allergies are flagged. "I ate this" logs a meal.
- **Food log**: scan a barcode with the camera (Chrome's built-in reader, or a decoder loaded on demand in Safari), search by name, or add by hand. Products come from the free Open Food Facts database; allergens and vegan/vegetarian status are checked against your profile. Daily totals show against your targets.
- **Faster logging**: a Quick add row of saved meals, ★ favourites and recent foods; copy a meal from the day before in one tap; save any meal (e.g. "Weekday breakfast") to add it whole next time.
- **Photo logging** (needs a Gemini key): snap your plate, Gemini estimates each food's amount and nutrition, you adjust the grams or drop items, then add.
- **Water**: tap to add a glass or bottle against your daily water target.
- **Trends** in Progress: calories, protein and water per day over 14 or 30 days against your targets, with averages and days on target (today is left out of averages until it's over).
- The Ask coach sees your targets and the week's logged intake.

## Your own exercises
In **Exercises**, tap **+ Add exercise** to add one by hand (name, movement, equipment, muscles, style, where you can do it, form cues, and which sore areas should rule it out). Or tap **✨ Add with AI**, describe what you want ("kettlebell moves for shoulders") and tick the suggestions to keep. Your exercises carry a ★ Mine or ✨ AI tag. New plans can use them, and the injury and pregnancy safety rules apply to them. Any exercise, built-in or yours, can be set to "Don't use in my plans". Each person on the device has their own list (up to 60), and it is included in backups.

## Usage & diagnostics
Settings → **Open diagnostics** shows every Gemini call made from this device: calls, tokens (input, output and thinking), average response time, a tokens-per-day chart, a per-feature breakdown and the last 25 calls with any errors. Enter your own per-million prices for an estimated cost. Prompts, replies and your API key are never logged; the log keeps the latest 500 calls on this device only.

The same screen shows storage used per area (each can be cleared), "Protect my data" (asks the browser not to evict it), re-running guided setup, the app version, the offline cache, and an "Export diagnostics" JSON for troubleshooting.

## What's New in v2
- **20 Parametric Animations for 68 Exercises:** Each exercise has a form animation (squat, hinge, curl, pushdown, calf raise, plank, push-up, pull-up and more), including bespoke silhouettes for **Glute Bridge**, **Bilateral Lateral Raise**, **Seated Hamstring Curl**, and **Anti-Rotation Pallof Press**, with Play/Pause, `0.5x` Slow-Mo, and phase scrubbing.
- **Conversational AI Coach Intake (`CoachIntakeChat.jsx`):** Chat naturally about sleep, aches, schedule, and preferences to auto-update your profile before generating a plan.
- **Deeper Vitals + Metric/Imperial Toggle:** Switch seamlessly between `cm / kg` and `ft-in / lbs`, with average sleep hours, stress level, and optional body-fat / BP context folded into readiness scoring.
- **Multi-Week Progressive Training Blocks (`1–4 Weeks`):** Generates structured multi-week progression (RPE, sets, and rep ramps) with Week tabs (`W1–W4`) and phase rules.
- **Custom Free-Text Swap & Adapt Prompts:** Type any ad-hoc constraint (*"Left wrist hurts"*, *"Only 15 min, upper body only"*) alongside one-tap quick chips.
- **Deploy-Ready for Cloudflare Pages & GitHub Pages:** Includes `.gitignore`, `public/_headers`, `.github/workflows/deploy-pages.yml`, and `DEPLOY_HANDOVER.md`.

## Quick Start
```bash
npm install
npm run dev
```
See `DEPLOY_HANDOVER.md` for one-step Cloudflare Pages and GitHub Pages deployment instructions.

## Credits
Exercise and background photos come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), released into the public domain (Unlicense). Photos are resized and stored in `public/photos` and `public/bg`.

## Android app (Capacitor)

The same React app is wrapped as a native Android app with [Capacitor](https://capacitorjs.com). The web build on GitHub Pages is unchanged.

- **Get the APK:** every push to `main` runs *Build Android APK* and publishes the file to the **Android (latest)** release. Open that release on your phone, tap the `.apk`, and allow installs from your browser when asked. PR builds attach the APK as a workflow artifact.
- **Updates:** builds are signed with a fixed sideload key, so a new APK installs over the old one and keeps your data. (Play Store releases will need a separate upload key.)
- **Your data:** the app keeps its own storage, separate from the browser PWA. Move data across with Settings → export/import backup.
- **Local build:** Node 24+, JDK 21 and the Android SDK. `npm run android`, then open `android/` in Android Studio or run `./gradlew assembleDebug` there.
- **Icons/splash:** `scripts/make-icons.sh`, then `npx capacitor-assets generate --android`.
