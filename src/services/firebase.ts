import { initializeApp, getApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAuth, inMemoryPersistence, type Auth } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache, type Firestore } from 'firebase/firestore';
import {
  getToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from 'firebase/app-check';
import { fetchAndActivate, getRemoteConfig, getString } from 'firebase/remote-config';

export class AppCheckSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppCheckSetupError';
  }
}

/** Fail before sending document text if cloud-first attestation is broken. */
export async function requireCloudAttestation(): Promise<void> {
  try {
    const { appCheck } = getFirebaseServices({ cloud: true });
    if (!appCheck) throw new Error('App Check provider missing');
    await getToken(appCheck);
  } catch (error) {
    // Log only an SDK category and HTTP status, never tokens or document text.
    const failure = error as { code?: unknown; customData?: { httpStatus?: unknown } } | null;
    const code =
      typeof failure?.code === 'string' && /^appCheck\/[a-z-]+$/u.test(failure.code)
        ? failure.code
        : 'appCheck/unavailable';
    const httpStatus = Number(failure?.customData?.httpStatus);
    console.warn('Cloud attestation failed', code, Number.isInteger(httpStatus) ? httpStatus : '');
    const localhost =
      typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname);
    throw new AppCheckSetupError(
      localhost
        ? 'Cloud AI was not started: App Check cannot verify this localhost preview. Use the registered hosted app, or authorize a temporary development debug token in Firebase. Strict local still works; no document text was sent by this attempt.'
        : 'Cloud AI was not started: App Check could not verify this app. Check the Firebase web-app registration, reCAPTCHA site key and allowed hosting domain. No document text was sent by this attempt.',
    );
  }
}

export interface FirebaseServices {
  readonly app: FirebaseApp;
  readonly auth: Auth;
  readonly firestore: Firestore;
  readonly appCheck: AppCheck | null;
}
let services: FirebaseServices | undefined;
export const isExtension = () =>
  typeof location !== 'undefined' && location.protocol === 'chrome-extension:';
export function firebaseConfigured(): boolean {
  const e = import.meta.env;
  return !!(e.VITE_FIREBASE_API_KEY && e.VITE_FIREBASE_PROJECT_ID && e.VITE_FIREBASE_APP_ID);
}
/** Lazy initialization: scrubbing/rendering alone makes no Firebase requests. */
export function getFirebaseServices(
  options: { cloud: boolean } = { cloud: false },
): FirebaseServices {
  if (!firebaseConfigured())
    throw new Error('Firebase is not configured. Add the public web configuration to .env.local.');
  const e = import.meta.env;
  if (options.cloud && (isExtension() || !e.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY))
    throw new Error('Cloud AI needs the web companion and a registered App Check provider.');
  if (!services) {
    const app = getApps().some((a) => a.name === 'medbridge')
      ? getApp('medbridge')
      : initializeApp(
          {
            apiKey: e.VITE_FIREBASE_API_KEY,
            authDomain: e.VITE_FIREBASE_AUTH_DOMAIN,
            projectId: e.VITE_FIREBASE_PROJECT_ID,
            appId: e.VITE_FIREBASE_APP_ID,
          },
          'medbridge',
        );
    const auth = initializeAuth(app, { persistence: inMemoryPersistence });
    const firestore = initializeFirestore(app, { localCache: memoryLocalCache() });
    services = { app, auth, firestore, appCheck: null };
  }
  // AI Logic captures its App Check provider when first constructed, including
  // local-only instances. Install it before that point so later consented cloud
  // fallback cannot accidentally reuse an AI instance with no attestation.
  if (!services.appCheck && !isExtension() && e.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY) {
    if (
      import.meta.env.DEV &&
      import.meta.env.VITE_APPCHECK_DEBUG === 'true' &&
      ['localhost', '127.0.0.1'].includes(location.hostname)
    ) {
      (
        self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: boolean }
      ).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
    const appCheck = initializeAppCheck(services.app, {
      provider: new ReCaptchaEnterpriseProvider(e.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
    services = { ...services, appCheck };
  }
  return services;
}

export interface RemoteSettings {
  /** Gemini model used for cloud inference; changeable in Remote Config without a redeploy. */
  readonly cloudModel: string;
}
let remote: Promise<RemoteSettings> | undefined;
/**
 * Firebase Remote Config holds non-sensitive app settings (never document text).
 * Missing setup, offline use or a slow fetch falls back to the built-in default.
 */
export function remoteSettings(): Promise<RemoteSettings> {
  remote ??= (async () => {
    const fallback = {
      cloudModel: import.meta.env.VITE_FIREBASE_CLOUD_MODEL || 'gemini-3.5-flash-lite',
    };
    try {
      if (isExtension() || (typeof navigator !== 'undefined' && navigator.onLine === false))
        return fallback;
      const { app } = getFirebaseServices();
      const config = getRemoteConfig(app);
      config.settings.minimumFetchIntervalMillis = 60 * 60 * 1000;
      config.settings.fetchTimeoutMillis = 4000;
      config.defaultConfig = { cloud_model: fallback.cloudModel };
      await fetchAndActivate(config);
      const cloudModel = getString(config, 'cloud_model').trim();
      return {
        cloudModel: /^[a-z0-9.-]{3,80}$/u.test(cloudModel) ? cloudModel : fallback.cloudModel,
      };
    } catch {
      return fallback;
    }
  })();
  return remote;
}
