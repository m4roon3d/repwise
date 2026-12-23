import { buildSnapshot, hasLocalData, isSnapshot, restoreSnapshot, runAutoBackup } from '../services/autoBackup';
import { importBackupJson } from '../services/storage';

describe('automatic backup snapshots', () => {
  beforeEach(() => localStorage.clear());

  it('captures every person but never the API key', () => {
    localStorage.setItem('mf_byok_gemini_api_key', 'secret');
    localStorage.setItem('mf_workout_logs_v1', '[1]');
    localStorage.setItem('mf_p_abc__workout_logs_v1', '[2]');
    localStorage.setItem('other_app', 'x');
    const snap = buildSnapshot(new Date('2026-12-23T00:00:00Z'));
    expect(isSnapshot(snap)).toBe(true);
    expect(snap.keys).toEqual({ mf_workout_logs_v1: '[1]', mf_p_abc__workout_logs_v1: '[2]' });
  });

  it('restores keys, replacing old data but keeping the API key', () => {
    localStorage.setItem('mf_byok_gemini_api_key', 'secret');
    localStorage.setItem('mf_food_log_v1', '[]');
    restoreSnapshot({ format: 'repwise-snapshot', version: 1, takenAt: '', keys: { mf_workout_logs_v1: '[9]', evil: 'x' } });
    expect(localStorage.getItem('mf_workout_logs_v1')).toBe('[9]');
    expect(localStorage.getItem('mf_food_log_v1')).toBeNull();
    expect(localStorage.getItem('evil')).toBeNull();
    expect(localStorage.getItem('mf_byok_gemini_api_key')).toBe('secret');
  });

  it('treats theme and onboarding flags alone as an empty device', () => {
    localStorage.setItem('mf_theme_v1', 'studio');
    localStorage.setItem('mf_onboarded_v1', '1');
    expect(hasLocalData()).toBe(false);
    localStorage.setItem('mf_profile_v1', '{}');
    expect(hasLocalData()).toBe(true);
  });

  it('"Restore JSON" accepts an automatic backup file', () => {
    const snap = { format: 'repwise-snapshot', version: 1, takenAt: '', keys: { mf_profiles_v1: '[{"id":"default","name":""}]' } };
    const out = importBackupJson(JSON.stringify(snap));
    expect(out.fullRestore).toBe(true);
    expect(localStorage.getItem('mf_profiles_v1')).toContain('default');
  });

  it('does nothing in the browser build', async () => {
    localStorage.setItem('mf_profile_v1', '{}');
    await expect(runAutoBackup({ force: true })).resolves.toBeNull();
  });
});
