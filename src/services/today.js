// What the Today screen shows: the next session in the plan, this week's training days and the streak.
// Logs don't record which plan day they belong to, so sessions are counted as distinct training dates
// since the plan was made, and the plan's days are taken in order.

const DAY = 86400000;
const dateKey = (ts) => new Date(ts).toDateString();

/** Monday 00:00 of the week containing `now`. */
export function weekStart(now = Date.now()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // Mon = 0
  return d.getTime() - dow * DAY;
}

/**
 * The session to do next (or the one already done today).
 * Returns { weekIdx, dayIdx, day, number, total, doneToday, blockDone } or null with no plan.
 */
export function nextSession(plan, logs = [], now = Date.now()) {
  const flat = (plan?.weeks || []).flatMap((w, weekIdx) => (w.days || []).map((day, dayIdx) => ({ weekIdx, dayIdx, day, weekNumber: w.week_number || weekIdx + 1 })));
  if (!flat.length) return null;
  // generatedAt is an ISO string on plans (a number on some older ones).
  const g = plan.generatedAt;
  const since = (typeof g === 'number' ? g : Date.parse(g)) || 0;
  const dates = [...new Set(logs.filter((l) => l.ts >= since).map((l) => dateKey(l.ts)))];
  const doneToday = dates.includes(dateKey(now));
  const done = dates.length;
  const blockDone = !doneToday && done >= flat.length;
  const idx = Math.min(doneToday ? Math.max(0, done - 1) : done, flat.length - 1);
  return { ...flat[idx], number: idx + 1, total: flat.length, doneToday, blockDone };
}

/** Mon–Sun of this week: { label, trained, isToday, future }. */
export function weekDays(logs = [], now = Date.now()) {
  const start = weekStart(now);
  const trained = new Set(logs.map((l) => dateKey(l.ts)));
  const today = dateKey(now);
  return ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => {
    const ts = start + i * DAY + DAY / 2;
    return { label, trained: trained.has(dateKey(ts)), isToday: dateKey(ts) === today, future: ts > now && dateKey(ts) !== today };
  });
}

/**
 * Weeks in a row with at least one training day, counting this week only once it has one
 * (so a fresh Monday doesn't break the streak).
 */
export function weekStreak(logs = [], now = Date.now()) {
  if (!logs.length) return 0;
  const weeks = new Set(logs.map((l) => weekStart(l.ts)));
  let w = weekStart(now);
  if (!weeks.has(w)) w -= 7 * DAY;
  let n = 0;
  while (weeks.has(w)) {
    n += 1;
    w -= 7 * DAY;
  }
  return n;
}

/** Training days this week vs the plan's days per week. */
export function weekProgress(plan, logs = [], now = Date.now()) {
  const start = weekStart(now);
  const days = new Set(logs.filter((l) => l.ts >= start).map((l) => dateKey(l.ts))).size;
  const target = Math.max(1, plan?.weeks?.[0]?.days?.length || 3);
  return { days, target, pct: Math.min(1, days / target) };
}

export function greeting(now = Date.now()) {
  const h = new Date(now).getHours();
  return h < 5 ? 'Late night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
}
