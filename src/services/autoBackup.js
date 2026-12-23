// Automatic backup for the Android app.
//
// A snapshot is every Repwise key on the device (all people, all data) except the API key.
// It is written to two places:
//   1. App storage (backups/repwise-latest.json). Android's own backup copies this to the user's
//      Google account, and puts it back when the app is reinstalled or moved to a new phone.
//   2. Documents/Repwise/repwise-backup-YYYY-MM-DD.json, one per day, last 7 kept. A visible copy the
//      user can find in their Files app, share, or restore with "Restore JSON".
// On a fresh install with no data, the app offers to restore from (1) before it starts.
import { isNative } from './native';

const SNAPSHOT_FORMAT = 'repwise-snapshot';
const LATEST_PATH = 'backups/repwise-latest.json';
const VISIBLE_DIR = 'Repwise';
const KEEP_DAYS = 7;
const MIN_GAP_MS = 10 * 60 * 1000;
const STATUS_KEY = 'mf_autobackup_status_v1'; // device-level, never part of a snapshot
const EXCLUDED = new Set(['mf_byok_gemini_api_key', STATUS_KEY]);

function allKeys() {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith('mf_') && !EXCLUDED.has(k));
  } catch {
    return [];
  }
}

/** True when the device holds any Repwise data worth keeping. */
export function hasLocalData() {
  return allKeys().some((k) => k !== 'mf_onboarded_v1' && !/active_profile|_theme/.test(k));
}

export function buildSnapshot(now = new Date()) {
  const keys = {};
  for (const k of allKeys()) keys[k] = localStorage.getItem(k);
  return { format: SNAPSHOT_FORMAT, version: 1, takenAt: now.toISOString(), keys };
}

export function isSnapshot(data) {
  return !!data && data.format === SNAPSHOT_FORMAT && data.keys && typeof data.keys === 'object';
}

/** Writes a snapshot back. Existing Repwise keys (except the API key) are replaced. */
export function restoreSnapshot(data) {
  if (!isSnapshot(data)) throw new Error('This is not a Repwise automatic backup.');
  for (const k of allKeys()) localStorage.removeItem(k);
  let n = 0;
  for (const [k, v] of Object.entries(data.keys)) {
    if (typeof k === 'string' && k.startsWith('mf_') && !EXCLUDED.has(k) && typeof v === 'string') {
      localStorage.setItem(k, v);
      n += 1;
    }
  }
  return n;
}

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return String(h >>> 0);
}

export function loadBackupStatus() {
  try {
    return JSON.parse(localStorage.getItem(STATUS_KEY) || 'null');
  } catch {
    return null;
  }
}
function saveBackupStatus(s) {
  try {
    localStorage.setItem(STATUS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

async function fs() {
  const m = await import('@capacitor/filesystem');
  return { Filesystem: m.Filesystem, Directory: m.Directory, Encoding: m.Encoding };
}

/**
 * Saves a snapshot if something changed (or `force`). Skips when the last save was under
 * 10 minutes ago, unless forced. Returns the new status, or null when nothing was written.
 */
export async function runAutoBackup({ force = false, now = new Date() } = {}) {
  if (!isNative() || !hasLocalData()) return null;
  const prev = loadBackupStatus();
  const snap = buildSnapshot(now);
  const body = JSON.stringify(snap.keys);
  const h = hash(body);
  if (!force && prev) {
    if (prev.hash === h) return null;
    if (now - new Date(prev.at) < MIN_GAP_MS) return null;
  }
  const { Filesystem, Directory, Encoding } = await fs();
  const text = JSON.stringify(snap);
  await Filesystem.writeFile({ path: LATEST_PATH, data: text, directory: Directory.Data, encoding: Encoding.UTF8, recursive: true });

  // Visible daily copy. A failure here (storage full, restricted device) must not undo the main save.
  let visible = prev?.visible || null;
  try {
    const day = now.toISOString().slice(0, 10);
    const name = `repwise-backup-${day}.json`;
    await Filesystem.writeFile({ path: `${VISIBLE_DIR}/${name}`, data: text, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
    visible = `Documents/${VISIBLE_DIR}/${name}`;
    const { files } = await Filesystem.readdir({ path: VISIBLE_DIR, directory: Directory.Documents });
    const old = files
      .map((f) => (typeof f === 'string' ? f : f.name))
      .filter((n) => /^repwise-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n))
      .sort()
      .slice(0, -KEEP_DAYS);
    for (const n of old) await Filesystem.deleteFile({ path: `${VISIBLE_DIR}/${n}`, directory: Directory.Documents }).catch(() => {});
  } catch {
    /* keep going */
  }
  const status = { at: now.toISOString(), hash: h, visible };
  saveBackupStatus(status);
  return status;
}

/** The snapshot Android restored with the app, if any. */
export async function readLatestSnapshot() {
  if (!isNative()) return null;
  try {
    const { Filesystem, Directory, Encoding } = await fs();
    const { data } = await Filesystem.readFile({ path: LATEST_PATH, directory: Directory.Data, encoding: Encoding.UTF8 });
    const snap = JSON.parse(typeof data === 'string' ? data : await data.text());
    return isSnapshot(snap) ? snap : null;
  } catch {
    return null;
  }
}

/**
 * Before the app renders: on a device with no Repwise data but a restored snapshot (reinstall,
 * new phone), ask once whether to bring the data back.
 */
export async function offerRestoreOnFreshInstall() {
  if (!isNative() || hasLocalData()) return false;
  const snap = await readLatestSnapshot();
  if (!snap || !Object.keys(snap.keys).length) return false;
  const when = new Date(snap.takenAt).toLocaleString();
  // eslint-disable-next-line no-alert
  if (!window.confirm(`Found a Repwise backup from ${when}. Restore your data?\n\nYou'll need to add your Gemini API key again.`)) return false;
  restoreSnapshot(snap);
  return true;
}

/** Background saving: when the app is hidden, and once at start. */
export function startAutoBackup() {
  if (!isNative()) return;
  const save = () => runAutoBackup().catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save();
  });
  setTimeout(save, 5000);
}
