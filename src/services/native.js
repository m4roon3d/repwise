// Thin layer over Capacitor so the rest of the app stays plain web code.
// On the web (GitHub Pages PWA) every function here is a no-op.
import { Capacitor, SystemBars, SystemBarsStyle, registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';

export function isNative() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** Match the status/navigation bar icons to the look on screen ("studio" is dark, "sage" is light). */
export function syncSystemBars(look) {
  if (!isNative()) return;
  // Dark content needs light icons (SystemBarsStyle.Dark), and the other way round.
  SystemBars.setStyle({ style: look === 'studio' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}

/**
 * Android hardware/gesture back. `handler` returns true when it handled the press
 * (closed something or went back a page); otherwise the app is sent to the background.
 * Returns an unsubscribe function.
 */
export function onBackButton(handler) {
  if (!isNative()) return () => {};
  const sub = CapApp.addListener('backButton', () => {
    if (!handler()) CapApp.minimizeApp().catch(() => {});
  });
  return () => {
    sub.then((h) => h.remove()).catch(() => {});
  };
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error || new Error('Could not read the file.'));
    r.readAsDataURL(blob);
  });
}

/**
 * The Android WebView can't download blobs or use the Web Share API, so in the app a file
 * (backup, diagnostics, PB card) is written to the cache and handed to the Android share sheet,
 * where it can be saved to Files/Drive or sent on. Resolves 'shared', or 'cancelled' if dismissed.
 */
export async function shareFileNative(blob, filename, title) {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const data = await blobToBase64(blob);
  const { uri } = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache });
  try {
    await Share.share({ title, files: [uri], dialogTitle: title });
    return 'shared';
  } catch (e) {
    if (/cancel/i.test(String(e?.message || e))) return 'cancelled';
    throw e;
  }
}

// ---- Live workout: rest alerts, haptics, screen awake ----------------------------------------------

const REST_CHANNEL = 'rest-timer';
let restSetup = null;

/**
 * One-time prep when a workout starts (a tap, so Android may show its notification prompt):
 * asks for notification permission and creates a high-importance channel that buzzes.
 * Resolves whether exact alarms are allowed, so the alert lands on the second rather than a bit late.
 */
export function prepareRestAlerts() {
  if (!isNative()) return Promise.resolve({ notify: false, exact: false });
  if (!restSetup) {
    restSetup = (async () => {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const perm = await LocalNotifications.requestPermissions().catch(() => ({ display: 'denied' }));
      await LocalNotifications.createChannel({
        id: REST_CHANNEL,
        name: 'Rest timer',
        description: 'Tells you when rest between sets is over',
        importance: 5,
        visibility: 1,
        vibration: true,
      }).catch(() => {});
      const exact = await LocalNotifications.checkExactNotificationSetting().catch(() => ({ exact_alarm: 'granted' }));
      return { notify: perm.display === 'granted', exact: exact.exact_alarm === 'granted' };
    })().catch(() => {
      restSetup = null;
      return { notify: false, exact: false };
    });
  }
  return restSetup;
}

// Native rest timer (android/.../rest/): a lock-screen countdown with +15s and Skip, and the
// "Rest over" alert when the app is out of sight. See RestTimerPlugin.java.
const RestTimer = registerPlugin('RestTimer');

/** Starts (or moves) the lock-screen countdown and end-of-rest alert. */
export async function scheduleRestAlert(endsAt, nextUp) {
  if (!isNative() || !(endsAt > Date.now() + 1000)) return;
  await prepareRestAlerts();
  await RestTimer.start({ endsAt: Math.round(endsAt), label: nextUp || '' }).catch(() => {});
}

export async function cancelRestAlert() {
  if (!isNative()) return;
  await RestTimer.stop().catch(() => {});
}

/** When +15s or Skip is tapped on the notification, or rest ends, while the app is open. */
export function onRestChanged(cb) {
  if (!isNative()) return () => {};
  const sub = RestTimer.addListener('restChanged', (e) => cb(Number(e?.endsAt) || 0));
  return () => {
    sub.then((h) => h.remove()).catch(() => {});
  };
}

/** Current end time held by the native timer (0 = no rest running). */
export async function restTimerEndsAt() {
  if (!isNative()) return 0;
  const r = await RestTimer.getState().catch(() => null);
  return Number(r?.endsAt) || 0;
}

/** Settings: whether rest alerts may fire to the second, and a way to allow it. */
export async function exactAlarmStatus() {
  if (!isNative()) return null;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const r = await LocalNotifications.checkExactNotificationSetting().catch(() => null);
  return r ? r.exact_alarm === 'granted' : null;
}
export async function openExactAlarmSetting() {
  if (!isNative()) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  await LocalNotifications.changeExactNotificationSetting().catch(() => {});
  restSetup = null;
}

/** 'tap' when a set is logged, 'done' when rest ends. Falls back to the web vibration API. */
export function buzz(kind = 'tap') {
  if (!isNative()) {
    navigator.vibrate?.(kind === 'done' ? [120, 80, 120] : 30);
    return;
  }
  import('@capacitor/haptics')
    .then(({ Haptics, ImpactStyle }) =>
      kind === 'done' ? Haptics.vibrate({ duration: 400 }) : Haptics.impact({ style: ImpactStyle.Medium })
    )
    .catch(() => {});
}

/**
 * Keep the screen on while a workout is open. Uses the native flag in the app and the
 * Screen Wake Lock API on the web (re-taken when the tab comes back). Returns a release function.
 */
export function keepScreenOn() {
  if (isNative()) {
    let on = true;
    import('@capacitor-community/keep-awake').then(({ KeepAwake }) => on && KeepAwake.keepAwake()).catch(() => {});
    return () => {
      on = false;
      import('@capacitor-community/keep-awake').then(({ KeepAwake }) => KeepAwake.allowSleep()).catch(() => {});
    };
  }
  if (!('wakeLock' in navigator)) return () => {};
  let lock = null;
  let active = true;
  const take = () => {
    if (!active || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then((l) => (active ? (lock = l) : l.release())).catch(() => {});
  };
  document.addEventListener('visibilitychange', take);
  take();
  return () => {
    active = false;
    document.removeEventListener('visibilitychange', take);
    lock?.release().catch(() => {});
  };
}

/**
 * Links into the app (repwise://start from the home screen widget). Calls `cb(url)` for the
 * link that launched the app and for any that arrive while it runs. Returns an unsubscribe.
 */
export function onAppLink(cb) {
  if (!isNative()) return () => {};
  CapApp.getLaunchUrl()
    .then((r) => r?.url && cb(r.url))
    .catch(() => {});
  const sub = CapApp.addListener('appUrlOpen', (e) => e?.url && cb(e.url));
  return () => {
    sub.then((h) => h.remove()).catch(() => {});
  };
}
