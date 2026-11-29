import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { WorkspaceProvider } from './state/Workspace';
import { LanguageProvider } from './i18n/Language';
import { CarePlanProvider } from './state/CarePlan';
import './modern.css';
import './responsive.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <CarePlanProvider>
        <WorkspaceProvider>
          <App />
        </WorkspaceProvider>
      </CarePlanProvider>
    </LanguageProvider>
  </StrictMode>,
);
// Only app-shell assets are precached. Never cache patient files or AI responses.
if (
  import.meta.env.PROD &&
  location.protocol !== 'chrome-extension:' &&
  !window.MedBrigeAndroid && // the Android app ships its files inside the APK
  'serviceWorker' in navigator
)
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
  });
import './sky.css';
import './identity.css';
import './complete.css';
import './tour.css';

import './workspace.css';
import './reference-colors.css';
import './replica.css';
import './simple.css';
import './fit.css';
