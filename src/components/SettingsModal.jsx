import React, { useEffect, useRef, useState } from 'react';
import { testGeminiConnection } from '../services/geminiCoach';
import { exportBackupJson, importBackupJson, loadHealthConnect } from '../services/storage';
import { loadBackupStatus, runAutoBackup } from '../services/autoBackup';
import {
  connectHealthConnect,
  disconnectHealthConnect,
  healthConnectAvailability,
  healthConnectGranted,
  openHealthConnect,
  syncHealthConnect,
} from '../services/healthSync';
import { exactAlarmStatus, isNative, openExactAlarmSetting, shareFileNative } from '../services/native';
import { THEMES } from '../services/theme';

const SWATCH = {
  studio: ['#0b0c0c', '#3ddc97', '#ffb547'],
  sage: ['#f1f6f1', '#006c4c', '#cde9da'],
  system: ['linear-gradient(135deg, #0b0c0c 50%, #f1f6f1 50%)', '#3ddc97', '#006c4c'],
};

const MODEL_PRESETS = [
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (Fast Default)' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Ultra-Light)' },
  { id: 'gemini-3.1-pro-preview', label: 'gemini-3.1-pro-preview (Deep Reasoning)' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Legacy Flash)' },
];

/** Android app only: when the automatic backup last ran, and where the visible copy is. */
function AutoBackupStatus() {
  const [status, setStatus] = useState(() => loadBackupStatus());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const now = async () => {
    setBusy(true);
    setErr('');
    try {
      setStatus((await runAutoBackup({ force: true })) || loadBackupStatus());
    } catch {
      setErr('Backup failed. Check that the phone has free space.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="autobackup">
      <p className="muted">
        <strong>Automatic backup is on.</strong> Everyone's data on this phone (not the API key) is saved whenever you
        leave the app, to your Google account through Android backup, and a daily copy goes to{' '}
        {status?.visible ? status.visible.replace(/\/[^/]+$/, '') : 'Documents/Repwise'} (last 7 days).{' '}
        {status ? `Last saved ${new Date(status.at).toLocaleString()}.` : 'Not saved yet.'}
      </p>
      {err && <div className="status-banner status-error">{err}</div>}
      <div className="button-row">
        <button type="button" className="secondary-btn" onClick={now} disabled={busy}>
          {busy ? 'Backing up…' : 'Back up now'}
        </button>
      </div>
    </div>
  );
}

/** Android app only: send body scans and workouts to Health Connect, for the person using the app now. */
function HealthConnectSetting() {
  const [avail, setAvail] = useState(null);
  const [state, setState] = useState(() => loadHealthConnect());
  const [granted, setGranted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const refresh = () => {
    setState(loadHealthConnect());
    healthConnectAvailability().then(setAvail);
    healthConnectGranted().then(setGranted);
  };
  useEffect(() => {
    refresh();
    const onVis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const run = async (fn) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fn();
      if (r?.lastSync) setMsg({ type: 'success', text: `Sent ${r.scans} body scans and ${r.sessions} workouts.` });
    } catch (e) {
      setMsg({ type: 'error', text: e?.message || 'Health Connect sync failed.' });
    } finally {
      setBusy(false);
      refresh();
    }
  };
  if (avail === null) return null;
  const on = state.enabled && granted;
  return (
    <>
      <hr className="divider" />
      <div className="backup-section">
        <h3>Health Connect</h3>
        {avail !== 'available' ? (
          <p className="muted">
            {avail === 'needs-update'
              ? 'Update Health Connect from the Play Store to sync your body scans and workouts.'
              : 'Health Connect is not available on this phone. On Android 13 or older, install it from the Play Store.'}
          </p>
        ) : (
          <>
            <p className="muted">
              {on
                ? `On for this person. Body scans (weight, body fat, lean mass) and workouts go to Health Connect when you leave the app. ${
                    state.lastSync ? `Last sync ${new Date(state.lastSync).toLocaleString()}.` : ''
                  }`
                : 'Send body scans (weight, body fat, lean mass) and workouts to Health Connect, so Google Fit and other health apps can see them. Turn this on only on the phone owner\'s own profile.'}
            </p>
            {msg && <div className={`status-banner status-${msg.type}`}>{msg.text}</div>}
            <div className="button-row">
              {on ? (
                <>
                  <button type="button" className="secondary-btn" disabled={busy} onClick={() => run(() => syncHealthConnect({ force: true }))}>
                    {busy ? 'Syncing…' : 'Sync now'}
                  </button>
                  <button type="button" className="secondary-btn" onClick={openHealthConnect}>
                    Manage in Health Connect
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      disconnectHealthConnect();
                      refresh();
                    }}
                  >
                    Turn off
                  </button>
                </>
              ) : (
                <button type="button" className="secondary-btn" disabled={busy} onClick={() => run(connectHealthConnect)}>
                  {busy ? 'Connecting…' : 'Connect Health Connect'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}

/** Android app only: rest alerts land on the second once "Alarms & reminders" is allowed. */
function RestAlertSetting() {
  const [exact, setExact] = useState(null);
  const refresh = () => exactAlarmStatus().then(setExact);
  useEffect(() => {
    refresh();
    const onVis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  if (exact === null) return null;
  return (
    <>
      <hr className="divider" />
      <div className="backup-section">
        <h3>Rest timer alerts</h3>
        <p className="muted">
          {exact
            ? 'Rest alerts fire on time, even with the screen off.'
            : 'Rest alerts may arrive a little late with the screen off. Allow "Alarms & reminders" for Repwise to make them exact.'}
        </p>
        {!exact && (
          <div className="button-row">
            <button type="button" className="secondary-btn" onClick={openExactAlarmSetting}>
              Allow exact alerts
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export default function SettingsModal({
  open,
  onClose,
  apiKey,
  model,
  onSaveSettings,
  onDataImported,
  onOpenDiagnostics,
  theme = 'studio',
  onThemeChange = () => {},
}) {
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftModel, setDraftModel] = useState(model);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusType, setStatusType] = useState('neutral');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setDraftKey(apiKey);
      setDraftModel(model);
      setStatusMsg('');
    }
  }, [open, apiKey, model]);

  if (!open) return null;

  const isCustomModel = !MODEL_PRESETS.some((m) => m.id === draftModel);

  const handleSave = () => {
    onSaveSettings(draftKey.trim(), draftModel.trim() || 'gemini-3.8-flash');
    setStatusType('success');
    setStatusMsg('Saved locally on this device.');
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg('');
    try {
      const reply = await testGeminiConnection(draftKey.trim(), draftModel.trim());
      setStatusType('success');
      setStatusMsg(`Connected to ${draftModel}: "${reply}"`);
      onSaveSettings(draftKey.trim(), draftModel.trim());
    } catch (err) {
      setStatusType('error');
      setStatusMsg(err?.message || 'Connection failed. Check your API key or model ID.');
    } finally {
      setTesting(false);
    }
  };

  const handleExport = async () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const name = `repwise-backup-${new Date().toISOString().slice(0, 10)}.json`;
    if (isNative()) {
      try {
        if ((await shareFileNative(blob, name, 'Repwise backup')) === 'cancelled') return;
        setStatusType('success');
        setStatusMsg('Backup ready to save (API key excluded).');
      } catch {
        setStatusType('error');
        setStatusMsg('Could not export the backup.');
      }
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    setStatusType('success');
    setStatusMsg('Exported profile & routine JSON (API key excluded).');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = importBackupJson(text);
      // An automatic backup can bring back several people and every area: simplest to start fresh.
      if (restored.fullRestore) {
        window.location.reload();
        return;
      }
      onDataImported(restored);
      setStatusType(restored.skipped?.length ? 'error' : 'success');
      setStatusMsg(
        restored.skipped?.length
          ? `Backup restored, but skipped unusable data: ${restored.skipped.join(', ')}. Your existing ${restored.skipped.join(' / ')} was kept.`
          : 'Backup restored successfully.'
      );
    } catch {
      setStatusType('error');
      setStatusMsg('Invalid backup JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Settings</h2>
            <p className="muted">Stored strictly in your browser&apos;s localStorage. Zero servers.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="form-group">
          <span className="eyebrow" id="look-label">Look</span>
          <div className="theme-picker" role="group" aria-labelledby="look-label" style={{ marginTop: '8px' }}>
            {THEMES.map((t) => (
              <button key={t.id} type="button" className="theme-option" aria-pressed={theme === t.id} onClick={() => onThemeChange(t.id)}>
                <span className="theme-swatch" style={{ background: SWATCH[t.id][0] }} aria-hidden="true">
                  <span style={{ background: SWATCH[t.id][1] }} />
                  <span style={{ background: SWATCH[t.id][2] }} />
                </span>
                <strong>{t.label}</strong>
                <small>{t.hint}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="gemini-key">Google AI Studio — Gemini API Key</label>
          <div className="input-row">
            <input
              id="gemini-key"
              type={showKey ? 'text' : 'password'}
              placeholder="AIzaSy..."
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              autoComplete="off"
            />
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setShowKey((s) => !s)}
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <small className="muted">
            Leave empty to use the built-in Local Fallback Engine. Tip: restrict your key to your deployed URL in Google Cloud Console.
          </small>
        </div>

        <div className="form-group">
          <label htmlFor="gemini-model">Gemini Model</label>
          <select
            id="gemini-model"
            value={isCustomModel ? '__custom__' : draftModel}
            onChange={(e) => {
              if (e.target.value !== '__custom__') {
                setDraftModel(e.target.value);
              } else {
                setDraftModel('');
              }
            }}
          >
            {MODEL_PRESETS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
            <option value="__custom__">Custom Model ID...</option>
          </select>

          {isCustomModel && (
            <input
              type="text"
              placeholder="Enter exact Gemini model ID (e.g. gemini-3.8-flash)"
              value={draftModel}
              onChange={(e) => setDraftModel(e.target.value)}
              style={{ marginTop: '8px' }}
            />
          )}
        </div>

        <div className="button-row">
          <button type="button" className="primary-btn" onClick={handleSave}>
            Save Settings
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleTest}
            disabled={testing || !draftKey.trim()}
          >
            {testing ? 'Testing...' : 'Test Connection'}
          </button>
        </div>

        {statusMsg && (
          <div className={`status-banner status-${statusType}`}>{statusMsg}</div>
        )}

        <hr className="divider" />

        <div className="backup-section">
          <h3>Data Backup (Log-Ready Schema)</h3>
          <p className="muted">
            Export your profile, routine, and feedback as JSON. Your API key is never included in exports.
          </p>
          <div className="button-row">
            <button type="button" className="secondary-btn" onClick={handleExport}>
              Export JSON Backup
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              Restore JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
          </div>
          {isNative() && <AutoBackupStatus />}
        </div>

        {isNative() && <HealthConnectSetting />}
        {isNative() && <RestAlertSetting />}

        <hr className="divider" />
        <div className="backup-section">
          <h3>Usage & diagnostics</h3>
          <p className="muted">Gemini calls and tokens, storage used, app version and clean-up tools.</p>
          <button type="button" className="secondary-btn" onClick={onOpenDiagnostics}>
            Open diagnostics
          </button>
        </div>
      </div>
    </div>
  );
}
