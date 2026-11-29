import type { HybridEngine, ModelReply } from './hybridAi';

/**
 * The Android app runs this same web app in a WebView. Android WebView has no
 * on-device Prompt API, so AI calls go to the native Firebase AI Logic Android SDK
 * (Gemini Nano through AICore, cloud Gemini as fallback) via this bridge.
 */
interface AndroidBridge {
  call(id: string, method: string, argsJson: string): void;
  cancel(id: string): void;
}
type Pending = {
  resolve: (value: string) => void;
  reject: (error: Error) => void;
  progress?: ((fraction: number) => void) | undefined;
};
declare global {
  interface Window {
    MedBrigeAndroid?: AndroidBridge;
    __medbrigeNative?: {
      settle(id: string, ok: boolean, payload: string): void;
      progress(id: string, fraction: number): void;
    };
  }
}

export const androidBridge = (): AndroidBridge | undefined =>
  typeof window === 'undefined' ? undefined : window.MedBrigeAndroid;

/** Chrome's built-in model, or Gemini Nano through the Android app. */
export const hasLocalModel = () =>
  typeof window !== 'undefined' && ('LanguageModel' in window || !!window.MedBrigeAndroid);

const pending = new Map<string, Pending>();
if (typeof window !== 'undefined')
  window.__medbrigeNative = {
    settle(id, ok, payload) {
      const job = pending.get(id);
      if (!job) return;
      pending.delete(id);
      if (ok) job.resolve(payload);
      else job.reject(new Error(payload));
    },
    progress(id, fraction) {
      pending.get(id)?.progress?.(fraction);
    },
  };

export function callNative(
  method: string,
  args: Record<string, unknown> = {},
  signal?: AbortSignal,
  progress?: (fraction: number) => void,
): Promise<string> {
  const bridge = androidBridge();
  if (!bridge) return Promise.reject(new Error('Not running in the MedBrige Android app.'));
  const id = crypto.randomUUID();
  return new Promise<string>((resolve, reject) => {
    pending.set(id, { resolve, reject, progress });
    signal?.addEventListener(
      'abort',
      () => {
        bridge.cancel(id);
        pending.delete(id);
        reject(new Error('Cancelled'));
      },
      { once: true },
    );
    bridge.call(id, method, JSON.stringify(args));
  });
}

export class NativeHybridEngine implements HybridEngine {
  async prepareLocal(onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<void> {
    await callNative('prepare', {}, signal, onProgress);
  }
  async generate(
    prompt: string,
    allowCloud: boolean,
    signal?: AbortSignal,
    preferCloud = false,
  ): Promise<ModelReply> {
    const mode = !allowCloud
      ? 'ONLY_ON_DEVICE'
      : preferCloud
        ? 'PREFER_IN_CLOUD'
        : 'PREFER_ON_DEVICE';
    const reply = JSON.parse(await callNative('generate', { prompt, mode }, signal)) as ModelReply;
    if (reply.source !== 'on-device' && reply.source !== 'cloud')
      throw new Error('Missing provenance');
    return reply;
  }
}
