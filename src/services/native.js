// Thin layer over Capacitor so the rest of the app stays plain web code.
// On the web (GitHub Pages PWA) every function here is a no-op.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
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
