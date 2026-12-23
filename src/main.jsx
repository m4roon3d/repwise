import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/montserrat/latin-800.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter-tight/latin-700.css';
import '@fontsource/inter-tight/latin-800.css';
import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-700.css';
import './styles.css';
import { applyTheme, loadTheme } from './services/theme';
import { isNative } from './services/native';
import { offerRestoreOnFreshInstall, startAutoBackup } from './services/autoBackup';
import { startHealthSync } from './services/healthSync';

// Paint the saved look before React renders, so there is no flash of the wrong theme.
applyTheme(loadTheme());

// The Android app ships its files inside the APK, so the offline service worker is only for the web build.
if ('serviceWorker' in navigator && import.meta.env.PROD && !isNative()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// In the Android app, a reinstall or new phone may bring back a backup: offer it before the first render.
offerRestoreOnFreshInstall()
  .catch(() => false)
  .then(() => {
    applyTheme(loadTheme());
    startAutoBackup();
    startHealthSync();
    ReactDOM.createRoot(document.getElementById('root')).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  });
