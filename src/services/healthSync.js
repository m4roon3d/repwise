// Health Connect sync (Android app): body scans and workouts go to the phone's Health Connect,
// where Google Fit, Samsung Health and others can read them. Turned on per person, because a
// phone's Health Connect belongs to one person. Native side: android/.../health/HealthSyncPlugin.kt.
import { registerPlugin } from '@capacitor/core';
import { isNative } from './native';
import { EXERCISE_MAP } from './catalog';
import { getActiveProfileId, loadBodyScans, loadHealthConnect, loadWorkoutLogs, saveHealthConnect } from './storage';

const HealthSync = registerPlugin('HealthSync');
const MIN_GAP_MS = 15 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');
const localDay = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Scans carry only a date: record them at 9:00 that morning, local time. */
export function scansPayload(scans) {
  return scans
    .map((s) => {
      const [y, m, d] = s.date.split('-').map(Number);
      const at = new Date(y, m - 1, d, 9, 0, 0).getTime();
      const out = { id: s.id, at };
      if (s.metrics.weightKg != null) out.weightKg = s.metrics.weightKg;
      if (s.metrics.pbf != null) out.pbf = s.metrics.pbf;
      if (s.metrics.ffmKg != null) out.ffmKg = s.metrics.ffmKg;
      return out;
    })
    .filter((s) => s.weightKg != null || s.pbf != null || s.ffmKg != null);
}

/**
 * One strength session per training day. Logs are saved as each exercise finishes, so the
 * session is taken to start 10 minutes before the first one and end at the last one
 * (at least 15 minutes long).
 */
export function sessionsPayload(logs, profileId = 'default') {
  const byDay = new Map();
  for (const l of logs) {
    const k = localDay(l.ts);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(l);
  }
  return [...byDay.entries()].map(([day, list]) => {
    list.sort((a, b) => a.ts - b.ts);
    const first = list[0].ts;
    const last = list[list.length - 1].ts;
    const start = first - 10 * 60 * 1000;
    const end = Math.max(last, start + 15 * 60 * 1000);
    const names = [...new Set(list.map((l) => EXERCISE_MAP[l.exercise_id]?.name || l.exercise_id))];
    const sets = list.reduce((n, l) => n + (l.sets?.length || 0), 0);
    const title = list.find((l) => l.dayTitle)?.dayTitle || 'Strength training';
    return { id: `${profileId}-${day}`, start, end, title, notes: `${names.join(', ')} · ${sets} sets (Repwise)` };
  });
}

/** 'available' | 'needs-update' | 'unavailable' (null on the web). */
export async function healthConnectAvailability() {
  if (!isNative()) return null;
  const r = await HealthSync.availability().catch(() => null);
  return r?.status || 'unavailable';
}

export async function healthConnectGranted() {
  if (!isNative()) return false;
  const r = await HealthSync.hasPermissions().catch(() => null);
  return !!r?.all;
}

/** Sends everything for the current person. Health Connect updates records it already has. */
export async function syncHealthConnect({ force = false } = {}) {
  if (!isNative()) return null;
  const s = loadHealthConnect();
  if (!s.enabled) return null;
  if (!force && s.lastSync && Date.now() - Date.parse(s.lastSync) < MIN_GAP_MS) return null;
  const scans = scansPayload(loadBodyScans());
  const sessions = sessionsPayload(loadWorkoutLogs(), getActiveProfileId());
  const a = await HealthSync.syncBody({ scans });
  const b = await HealthSync.syncWorkouts({ sessions });
  const lastSync = new Date().toISOString();
  saveHealthConnect({ enabled: true, lastSync });
  return { lastSync, records: (a?.written || 0) + (b?.written || 0), scans: scans.length, sessions: sessions.length };
}

/** Asks for Health Connect access, turns sync on for this person and sends everything. */
export async function connectHealthConnect() {
  const r = await HealthSync.requestPermissions();
  if (!r?.all) throw new Error(r?.any ? 'Some Health Connect permissions were not allowed.' : 'Health Connect access was not allowed.');
  saveHealthConnect({ enabled: true, lastSync: null });
  return syncHealthConnect({ force: true });
}

export function disconnectHealthConnect() {
  saveHealthConnect({ enabled: false, lastSync: null });
}

export function openHealthConnect() {
  return HealthSync.openSettings().catch(() => {});
}

/** Background: sync when the app is put away (at most every 15 minutes). */
export function startHealthSync() {
  if (!isNative()) return;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') syncHealthConnect().catch(() => {});
  });
}
