import { syncSystemBars } from './native';

// Two looks: Studio (dark, built for the gym floor) and Sage (the original light green). "system" follows the phone.
const KEY = 'mf_theme_v1';
export const THEMES = [
  { id: 'studio', label: 'Studio', hint: 'Dark. Easy to read between sets.' },
  { id: 'sage', label: 'Sage', hint: 'Light and green. The original look.' },
  { id: 'system', label: 'Match phone', hint: 'Studio at night, Sage by day, following your phone.' },
];
const META = { studio: '#0b0c0c', sage: '#fbfdf9' };

export function loadTheme() {
  try {
    const v = localStorage.getItem(KEY);
    return THEMES.some((t) => t.id === v) ? v : 'studio';
  } catch {
    return 'studio';
  }
}

export function saveTheme(id) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* private mode: the choice lasts for this visit */
  }
}

/** The look actually shown: resolves "system" with the phone's dark-mode setting. */
export function resolveTheme(id) {
  if (id !== 'system') return id === 'sage' ? 'sage' : 'studio';
  const dark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return dark ? 'studio' : 'sage';
}

export function applyTheme(id) {
  const look = resolveTheme(id);
  if (typeof document === 'undefined') return look;
  document.documentElement.dataset.theme = look;
  document.documentElement.style.colorScheme = look === 'studio' ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[look]);
  syncSystemBars(look);
  return look;
}
