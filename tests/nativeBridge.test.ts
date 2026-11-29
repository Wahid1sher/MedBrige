import { expect, it } from 'vitest';

it('routes AI calls through the Android bridge with the right Firebase AI Logic mode', async () => {
  const calls: { method: string; args: Record<string, unknown> }[] = [];
  const win = {} as Window;
  (globalThis as { window?: Window }).window = win;
  win.MedBrigeAndroid = {
    call(id, method, argsJson) {
      calls.push({ method, args: JSON.parse(argsJson) });
      const reply =
        method === 'generate' ? JSON.stringify({ text: '{}', source: 'on-device' }) : 'ready';
      queueMicrotask(() => win.__medbrigeNative!.settle(id, true, reply));
    },
    cancel() {},
  };
  const { NativeHybridEngine, hasLocalModel } = await import('../src/services/nativeBridge');
  const engine = new NativeHybridEngine();
  expect(hasLocalModel()).toBe(true);
  await engine.prepareLocal(() => {});
  expect(await engine.generate('p', false)).toEqual({ text: '{}', source: 'on-device' });
  await engine.generate('p', true);
  await engine.generate('p', true, undefined, true);
  expect(calls.map((c) => c.args.mode ?? c.method)).toEqual([
    'prepare',
    'ONLY_ON_DEVICE',
    'PREFER_ON_DEVICE',
    'PREFER_IN_CLOUD',
  ]);
  delete (globalThis as { window?: Window }).window;
});
