// Deterministic training-log maths: last-session lookup, next-load suggestion and prompt summaries.
// No AI involved, so it works offline and gives the same answer every time.
import { EXERCISE_MAP } from './catalogFilter';

export const KG_PER_LB = 0.45359237;

export const toDisplayWeight = (kg, unitSystem) =>
  unitSystem === 'imperial' ? Math.round((kg / KG_PER_LB) * 2) / 2 : Math.round(kg * 4) / 4;
export const fromDisplayWeight = (value, unitSystem) =>
  unitSystem === 'imperial' ? value * KG_PER_LB : value;
export const weightUnit = (unitSystem) => (unitSystem === 'imperial' ? 'lb' : 'kg');
export const formatWeight = (kg, unitSystem) => `${toDisplayWeight(kg, unitSystem)} ${weightUnit(unitSystem)}`;

const LOWER_BODY = new Set(['squat', 'hinge', 'lunge']);

/** Newest logged session for an exercise (logs are stored newest first), or null. */
export function lastSession(logs, exerciseId) {
  return (logs || []).find((l) => l.exercise_id === exerciseId) || null;
}

const heaviest = (entry) => Math.max(0, ...entry.sets.map((s) => s.weightKg));

/**
 * Double progression: earn the top of the rep range on EVERY set at the current load, then add weight.
 * Returns { action, weightKg, message } where action is start | increase | hold | reduce | reps.
 */
export function suggestNext(entry, item, unitSystem = 'metric') {
  if (!entry || !item) {
    return { action: 'start', weightKg: null, message: 'No history yet. Pick a weight you could lift for about 3 more reps than the target, then log it.' };
  }
  if (entry.unit === 'min') {
    const mins = Math.max(...entry.sets.map((s) => s.reps));
    return mins >= (item.minutes || 0)
      ? { action: 'reps', weightKg: null, message: `You did the full ${mins} minutes. Next time add 2 to 3 minutes, or pick up the pace slightly.` }
      : { action: 'hold', weightKg: null, message: `Aim for the full ${item.minutes || mins} minutes at an easy, steady pace.` };
  }
  if (entry.unit === 's') {
    const allTop = entry.sets.every((s) => s.reps >= (item.time_sec_max || 30));
    return allTop
      ? { action: 'reps', weightKg: null, message: 'You held the full time on every set. Add 5 to 10 seconds next time.' }
      : { action: 'hold', weightKg: null, message: `Build up to ${item.time_sec_max || 30} seconds on every set with steady breathing.` };
  }
  const unit = weightUnit(unitSystem);
  const top = heaviest(entry);
  const reps = entry.sets.map((s) => s.reps);
  const allTop = reps.every((r) => r >= item.rep_max);
  const worst = Math.min(...reps);
  const tooHard = entry.rpe != null && entry.rpe > Number(item.target_rpe) + 1;
  const pattern = EXERCISE_MAP[item.exercise_id]?.movement_pattern;

  // Bodyweight / mobility work: progress by reps and control, not load.
  if (top === 0) {
    return allTop && !tooHard
      ? { action: 'reps', weightKg: null, message: 'You hit the top of the range on every set. Slow the tempo, add a pause, or try a harder variation.' }
      : { action: 'reps', weightKg: null, message: `Aim for ${item.rep_max} clean reps on every set before making it harder.` };
  }

  const step = unitSystem === 'imperial' ? 5 : LOWER_BODY.has(pattern) ? 2.5 : 2;
  const topDisplay = toDisplayWeight(top, unitSystem);

  if (allTop && !tooHard) {
    const next = topDisplay + step;
    return { action: 'increase', weightKg: fromDisplayWeight(next, unitSystem), message: `Every set hit ${item.rep_max} reps. Go up to ${next} ${unit}.` };
  }
  if (worst < item.rep_min - 1 || tooHard) {
    const lighter = Math.max(step, Math.round((topDisplay * 0.9) / (step / 2)) * (step / 2));
    return {
      action: 'reduce',
      weightKg: fromDisplayWeight(lighter, unitSystem),
      message: tooHard ? `That felt very hard. Drop to about ${lighter} ${unit} and build back up.` : `Reps fell well short. Drop to about ${lighter} ${unit} and own the reps.`,
    };
  }
  return { action: 'hold', weightKg: top, message: `Stay at ${topDisplay} ${unit} and add reps. Aim for ${item.rep_max} on every set.` };
}

const day = 86400000;
const prettyId = (id) => String(id || '').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Compact text for prompts: the most recent session per exercise, newest first. */
export function summarizeLogsForPrompt(logs, unitSystem = 'metric', maxLines = 12) {
  const seen = new Set();
  const lines = [];
  for (const l of logs || []) {
    if (seen.has(l.exercise_id)) continue;
    seen.add(l.exercise_id);
    const name = EXERCISE_MAP[l.exercise_id]?.name || l.exercise_id;
    const sets = l.sets
      .map((s) => (l.unit ? `${s.reps}${l.unit}` : s.weightKg > 0 ? `${s.reps}x${toDisplayWeight(s.weightKg, unitSystem)}` : `${s.reps}`))
      .join(', ');
    const ago = Math.max(0, Math.round((Date.now() - l.ts) / day));
    lines.push(`- ${name}: ${sets}${weightUnitTag(l, unitSystem)}${l.rpe ? ` @RPE ${l.rpe}` : ''} (${ago === 0 ? 'today' : `${ago}d ago`})`);
    if (lines.length >= maxLines) break;
  }
  return lines.join('\n');
}
const weightUnitTag = (l, u) => (l.unit ? '' : l.sets.some((s) => s.weightKg > 0) ? ` ${weightUnit(u)}` : ' reps');

/** Whole-history counts for a small "you've done X" line. */
export function logStats(logs) {
  const sessions = new Set((logs || []).map((l) => new Date(l.ts).toDateString()));
  const week = (logs || []).filter((l) => Date.now() - l.ts < 7 * day);
  return { sessions: sessions.size, exercisesThisWeek: week.length };
}

/** Epley estimated one-rep max for the best set of a logged session (kg), or null for bodyweight work. */
export function sessionE1rm(entry) {
  const best = Math.max(0, ...entry.sets.filter((s) => s.weightKg > 0).map((s) => s.weightKg * (1 + Math.min(s.reps, 12) / 30)));
  return best > 0 ? Number(best.toFixed(1)) : null;
}

/** The most-logged loaded exercises with an estimated-1RM series (oldest first). */
export function strengthTrends(logs, limit = 4) {
  const byEx = new Map();
  for (const l of logs || []) {
    const e = sessionE1rm(l);
    if (e == null) continue;
    if (!byEx.has(l.exercise_id)) byEx.set(l.exercise_id, []);
    byEx.get(l.exercise_id).push({ ts: l.ts, value: e });
  }
  return [...byEx.entries()]
    .map(([id, pts]) => {
      const sorted = pts.sort((a, b) => a.ts - b.ts);
      return { id, name: EXERCISE_MAP[id]?.name || id, points: sorted, change: sorted.length > 1 ? sorted.at(-1).value - sorted[0].value : null };
    })
    .sort((a, b) => b.points.length - a.points.length || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Training days in each of the last `weeks` weeks (oldest first). */
export function weeklySessions(logs, weeks = 8, now = Date.now()) {
  const WEEK = 7 * 86400000;
  const out = Array.from({ length: weeks }, (_, i) => ({ start: now - (weeks - i) * WEEK, days: new Set() }));
  for (const l of logs || []) {
    const idx = weeks - 1 - Math.floor((now - l.ts) / WEEK);
    if (idx >= 0 && idx < weeks) out[idx].days.add(new Date(l.ts).toDateString());
  }
  return out.map((w) => ({ start: w.start, count: w.days.size }));
}

/**
 * Personal bests: a session whose best set beats every earlier session of that exercise.
 * Loaded moves compare estimated 1RM (Epley); bodyweight moves compare the most reps in one set; timed moves the longest set.
 * Returns newest first: { id, name, ts, weightKg, reps, unit, kind: 'load'|'reps'|'time', gain }.
 */
export function personalBests(logs = []) {
  const byEx = new Map();
  for (const l of [...logs].sort((a, b) => a.ts - b.ts)) {
    if (!l?.sets?.length) continue;
    const loaded = !l.unit && l.sets.some((s) => s.weightKg > 0);
    const kind = l.unit ? 'time' : loaded ? 'load' : 'reps';
    const best = loaded
      ? l.sets.filter((s) => s.weightKg > 0).reduce((b, s) => {
          const e = s.weightKg * (1 + Math.min(s.reps, 12) / 30);
          return e > b.score ? { score: e, weightKg: s.weightKg, reps: s.reps } : b;
        }, { score: 0 })
      : l.sets.reduce((b, s) => (s.reps > b.score ? { score: s.reps, weightKg: 0, reps: s.reps } : b), { score: 0 });
    const key = `${l.exercise_id}|${kind}`;
    const prev = byEx.get(key);
    if (!prev) {
      byEx.set(key, { score: best.score, prs: [] });
      continue;
    }
    if (best.score > prev.score + 1e-9) {
      prev.prs.push({ id: l.exercise_id, name: EXERCISE_MAP[l.exercise_id]?.name || prettyId(l.exercise_id), ts: l.ts, weightKg: best.weightKg, reps: best.reps, unit: l.unit || null, kind, gain: best.score - prev.score });
      prev.score = best.score;
    }
  }
  return [...byEx.values()].flatMap((v) => v.prs).sort((a, b) => b.ts - a.ts);
}

/** The last `weeks` weeks as Mon–Sun rows of { ts, trained, future } for a calendar grid (oldest first). */
export function trainingCalendar(logs = [], weeks = 5, now = Date.now()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const monday = d.getTime() - ((d.getDay() + 6) % 7) * day;
  const trained = new Set(logs.map((l) => new Date(l.ts).toDateString()));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const ts = monday - (weeks - 1 - w) * 7 * day + i * day + day / 2;
      return { ts, trained: trained.has(new Date(ts).toDateString()), future: ts > now + day / 2 };
    })
  );
}
