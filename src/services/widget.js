// Home screen widget (Android app): today's session, weekly progress and streak.
// The app computes what to show and hands it to the native widget (RepwiseWidgetProvider.java),
// which re-reads it every 30 minutes and switches to the "tomorrow" view after midnight.
import { registerPlugin } from '@capacitor/core';
import { isNative } from './native';
import { nextSession, weekProgress, weekStreak } from './today';

const DAY = 86400000;
const RepwiseWidget = registerPlugin('RepwiseWidget');

function view(plan, logs, now) {
  const s = nextSession(plan, logs, now);
  if (!s) return { label: 'Repwise', title: 'Build your plan', meta: 'Tap to get started', start: false };
  const d = s.day || {};
  const n = d.exercises?.length || 0;
  const meta = [n ? `${n} exercises` : '', d.estimated_minutes > 0 ? `~${d.estimated_minutes} min` : ''].filter(Boolean).join(' · ');
  const label = s.doneToday ? 'Done today' : s.blockDone ? 'Block complete' : 'Up next';
  return {
    label: `${label} · Week ${s.weekNumber}, day ${s.dayIdx + 1}`,
    title: d.day_label || d.focus || `Day ${s.dayIdx + 1}`,
    meta: s.doneToday ? 'Nice work. Rest up.' : meta,
    start: !s.doneToday && !s.blockDone,
  };
}

/** What the widget shows today, plus a fallback for tomorrow in case the app isn't opened. */
export function widgetData(plan, logs = [], now = Date.now()) {
  const p = weekProgress(plan, logs, now);
  const streak = weekStreak(logs, now);
  const tomorrow = new Date(now + DAY);
  tomorrow.setHours(6, 0, 0, 0);
  return {
    day: localDay(now), // yyyy-MM-dd on the phone's clock
    today: view(plan, logs, now),
    tomorrow: view(plan, logs, tomorrow.getTime()),
    week: plan ? `${p.days}/${p.target} this week` : '',
    streak: streak > 0 ? `${streak}-week streak` : '',
  };
}

function localDay(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let last = '';
/** Push fresh data to the widget (no-op on the web, and when nothing changed). */
export function updateWidget(plan, logs) {
  if (!isNative()) return;
  const json = JSON.stringify(widgetData(plan, logs));
  if (json === last) return;
  last = json;
  RepwiseWidget.update({ data: json }).catch(() => {
    last = '';
  });
}
