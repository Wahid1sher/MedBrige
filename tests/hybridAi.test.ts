import { describe, expect, it } from 'vitest';
import {
  createHybridAi,
  parseMedicationResponse,
  locateQuote,
  type HybridEngine,
  type Connectivity,
  type ModelReply,
} from '../src/services/hybridAi';
import {
  scrubPii,
  approveCloudProcessing,
  revokeCloudProcessing,
  type ScrubbedDocument,
} from '../src/services/piiScrubber';
const quote = 'Examplemed 0.5 mg tablet. Take 1 tablet by mouth once daily.';
const field = (value: string) => ({ value, quote });
const reply = JSON.stringify({
  medications: [
    {
      name: field('Examplemed'),
      strength: field('0.5 mg'),
      dose: field('1 tablet'),
      frequency: field('once daily'),
    },
  ],
});
function setup(
  options: {
    offline?: boolean;
    localFails?: boolean;
    response?: ModelReply;
    prepare?: () => Promise<void>;
  } = {},
) {
  const calls: { prompt: string; allowCloud: boolean }[] = [];
  const engine: HybridEngine = {
    prepareLocal:
      options.prepare ??
      (async () => {
        if (options.localFails) throw new Error('no hardware');
      }),
    generate: async (prompt, allowCloud) => {
      calls.push({ prompt, allowCloud });
      return options.response ?? { text: reply, source: allowCloud ? 'cloud' : 'on-device' };
    },
  };
  const service = createHybridAi({
    engine,
    connectivity: (): Connectivity => (options.offline ? 'offline' : 'online-hint'),
    now: () => 1,
  });
  return { service, calls };
}
describe('privacy-aware inference routing', () => {
  it('retries a source-invalid extraction once without expanding local-only privacy', async () => {
    let calls = 0;
    const service = createHybridAi({
      engine: {
        prepareLocal: async () => {},
        generate: async (_prompt, allowCloud) => {
          expect(allowCloud).toBe(false);
          calls++;
          return {
            text:
              calls === 1
                ? '{"medications":[{"name":{"value":"Missing","quote":"Missing"}}]}'
                : reply,
            source: 'on-device',
          };
        },
      },
      connectivity: () => 'online-hint',
      now: () => 0,
    });
    const result = await service.analyze({ document: scrubPii(quote), policy: 'local-only' });
    expect(calls).toBe(3); // retry + on-device name list
    expect(result.medications[0]!.name.value).toBe('Examplemed');
  });
  it('rejects the whole extraction after two invalid replies', async () => {
    const { service, calls } = setup({ response: { text: 'not JSON', source: 'on-device' } });
    await expect(
      service.analyze({ document: scrubPii(quote), policy: 'local-only' }),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
    expect(calls).toHaveLength(3); // two attempts + one on-device name-list rescue, which also fails
  });
  it('requires explicit cloud permission for Best quality before starting any model', async () => {
    const { service, calls } = setup();
    await expect(
      service.analyze({ document: scrubPii(quote), policy: 'cloud-first-with-consent' }),
    ).rejects.toThrow(/permission/);
    expect(calls).toHaveLength(0);
  });
  it('prefers cloud without waiting on local setup only when approved and online', async () => {
    let prepared = false;
    let preference: boolean | undefined;
    const document = scrubPii(quote);
    const service = createHybridAi({
      engine: {
        prepareLocal: async () => {
          prepared = true;
        },
        generate: async (_prompt, allowed, _signal, preferCloud) => {
          expect(allowed).toBe(true);
          preference = preferCloud;
          return { text: reply, source: 'cloud' };
        },
      },
      connectivity: () => 'online-hint',
      now: () => 0,
    });
    await expect(
      service.analyze({
        document,
        policy: 'cloud-first-with-consent',
        cloudPermit: approveCloudProcessing(document, true, 'cloud-first'),
      }),
    ).resolves.toMatchObject({ inferenceSource: 'cloud' });
    expect(prepared).toBe(false);
    expect(preference).toBe(true);
  });
  it('keeps Best quality on-device when offline', async () => {
    const { service, calls } = setup({ offline: true });
    const document = scrubPii(quote);
    await service.analyze({
      document,
      policy: 'cloud-first-with-consent',
      cloudPermit: approveCloudProcessing(document, true, 'cloud-first'),
    });
    expect(calls[0]!.allowCloud).toBe(false);
  });
  it('does not silently expand fallback-only permission into cloud-first processing', async () => {
    const { service, calls } = setup();
    const document = scrubPii(quote);
    await expect(
      service.analyze({
        document,
        policy: 'cloud-first-with-consent',
        cloudPermit: approveCloudProcessing(document, true),
      }),
    ).rejects.toThrow(/fresh permission/);
    expect(calls).toHaveLength(0);
  });
  it('defaults to a strict local-only request even when online', async () => {
    const { service, calls } = setup();
    const result = await service.analyze({ document: scrubPii(quote), policy: 'local-only' });
    expect(calls[0]!.allowCloud).toBe(false);
    expect(result.inferenceSource).toBe('on-device');
    expect(result.interactionScreening.status).toBe('not-performed');
  });
  it('does not call generate or fall back when private local initialization fails', async () => {
    const { service, calls } = setup({ localFails: true });
    await expect(
      service.analyze({ document: scrubPii(quote), policy: 'local-only' }),
    ).rejects.toMatchObject({ code: 'LOCAL_UNAVAILABLE' });
    expect(calls).toHaveLength(0);
  });
  it('requires cloud permission before any model is called', async () => {
    const { service, calls } = setup();
    await expect(
      service.analyze({ document: scrubPii(quote), policy: 'local-first-with-consent' }),
    ).rejects.toThrow(/permission/);
    expect(calls).toHaveLength(0);
  });
  it('allows SDK fallback with approved scrubbed text, never the raw name or MRN', async () => {
    const { service, calls } = setup({ localFails: true });
    const document = scrubPii(`Patient: Alex Example\nMRN: PRIVATE123\n${quote}`),
      permit = approveCloudProcessing(document, true);
    const result = await service.analyze({
      document,
      policy: 'local-first-with-consent',
      cloudPermit: permit,
    });
    expect(result.inferenceSource).toBe('cloud');
    expect(calls[0]!.allowCloud).toBe(true);
    expect(calls[0]!.prompt).not.toContain('Alex Example');
    expect(calls[0]!.prompt).not.toContain('PRIVATE123');
    expect(calls[0]!.prompt).toContain('[REDACTED:');
  });
  it('forces local inference when offline, even with cloud permission', async () => {
    const { service, calls } = setup({ offline: true });
    const document = scrubPii(quote);
    await service.analyze({
      document,
      policy: 'local-first-with-consent',
      cloudPermit: approveCloudProcessing(document, true),
    });
    expect(calls[0]!.allowCloud).toBe(false);
  });
  it('rechecks revoked consent after local model preparation', async () => {
    const document = scrubPii(quote),
      permit = approveCloudProcessing(document, true);
    const { service, calls } = setup({
      prepare: async () => {
        revokeCloudProcessing(permit);
        throw new Error('local unavailable');
      },
    });
    await expect(
      service.analyze({ document, policy: 'local-first-with-consent', cloudPermit: permit }),
    ).rejects.toThrow(/permission/);
    expect(calls).toHaveLength(0);
  });
  it('rejects edited documents and forged scrub results', async () => {
    const { service, calls } = setup();
    const document = scrubPii(quote),
      permit = approveCloudProcessing(document, true);
    await expect(
      service.analyze({
        document: scrubPii(quote + ' edited'),
        policy: 'local-first-with-consent',
        cloudPermit: permit,
      }),
    ).rejects.toThrow();
    await expect(
      service.analyze({ document: { ...document } as ScrubbedDocument, policy: 'local-only' }),
    ).rejects.toThrow(/fresh/);
    expect(calls).toHaveLength(0);
  });
  it('rejects unexpected cloud output from a private request', async () => {
    const { service } = setup({ response: { text: reply, source: 'cloud' } });
    await expect(
      service.analyze({ document: scrubPii(quote), policy: 'local-only' }),
    ).rejects.toMatchObject({ code: 'UNEXPECTED_CLOUD' });
  });
  it('never silently truncates a ten-page intake to fit local context', async () => {
    const { service, calls } = setup();
    await expect(
      service.analyze({ document: scrubPii(quote.repeat(200)), policy: 'local-only' }),
    ).resolves.toMatchObject({ inferenceSource: 'on-device' });
    expect(calls.length).toBeGreaterThan(1);
  });
  it('cancels before any model call', async () => {
    const controller = new AbortController();
    controller.abort();
    const { service, calls } = setup();
    await expect(
      service.analyze({
        document: scrubPii(quote),
        policy: 'local-only',
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(calls).toHaveLength(0);
  });
  it('rechecks connectivity immediately before allowing a fallback', async () => {
    let connection: Connectivity = 'online-hint';
    let cloudFlag: boolean | undefined;
    const document = scrubPii(quote);
    const engine: HybridEngine = {
      prepareLocal: async () => {
        connection = 'offline';
      },
      generate: async (_prompt, allow) => {
        cloudFlag = allow;
        return { text: reply, source: 'on-device' };
      },
    };
    await createHybridAi({ engine, connectivity: () => connection, now: () => 1 }).analyze({
      document,
      policy: 'local-first-with-consent',
      cloudPermit: approveCloudProcessing(document, true),
    });
    expect(cloudFlag).toBe(false);
  });
});
describe('AI source validation', () => {
  it('rejects the observed disclaimer-as-name failure even with valid source evidence', () => {
    const heading = 'FICTIONAL TEST ONLY. Not a real patient or prescription.';
    const data = JSON.parse(reply);
    data.medications[0].name = { value: heading, quote: heading };
    expect(() => parseMedicationResponse(JSON.stringify(data), `${heading}\n${quote}`)).toThrow(
      /name: incomplete/,
    );
  });
  it('accepts fictional and multiword medicine names without a drug-name dictionary', () => {
    const source = quote.replace('Examplemed', 'Example Compound XR');
    const data = JSON.parse(reply.replaceAll('Examplemed', 'Example Compound XR'));
    expect(parseMedicationResponse(JSON.stringify(data), source)[0]!.name.value).toBe(
      'Example Compound XR',
    );
  });
  it('rejects punctuation as timing and truncated once-daily frequency', () => {
    for (const [key, value] of [
      ['timing', '.'],
      ['frequency', 'once'],
    ] as const) {
      const data = JSON.parse(reply);
      data.medications[0][key] = field(value);
      expect(() => parseMedicationResponse(JSON.stringify(data), quote)).toThrow(/incomplete/);
    }
    const data = JSON.parse(reply);
    data.medications[0].frequency = { value: 'once', quote: 'once' };
    expect(() => parseMedicationResponse(JSON.stringify(data), quote)).toThrow(/incomplete/);
  });
  it('rejects dropped units and dosage forms even when a bare number occurs in the source', () => {
    for (const [key, value] of [
      ['strength', '0.5'],
      ['dose', '1'],
      ['route', 'tablet'],
    ]) {
      const data = JSON.parse(reply);
      data.medications[0][key!] = field(value!);
      expect(() => parseMedicationResponse(JSON.stringify(data), quote)).toThrow(/incomplete/);
    }
  });
  it('keeps exact source wording and missing timing as null', () => {
    const meds = parseMedicationResponse(reply, quote);
    expect(meds[0]!.strength!.value).toBe('0.5 mg');
    expect(meds[0]!.timing).toBe(null);
    expect(Object.isFrozen(meds)).toBe(true);
  });
  it('rejects 5 mg borrowed from 0.5 mg', () => {
    const data = JSON.parse(reply);
    data.medications[0].strength.value = '5 mg';
    expect(() => parseMedicationResponse(JSON.stringify(data), quote)).toThrow(/matched/);
  });
  it('rejects invented evidence, partial medicine names, and redacted values', () => {
    for (const patch of [
      { value: 'Example', quote },
      { value: '[REDACTED:MRN]', quote },
      { value: 'Examplemed', quote: 'Examplemed 20 mg.' },
    ]) {
      const data = JSON.parse(reply);
      data.medications[0].name = patch;
      expect(() => parseMedicationResponse(JSON.stringify(data), quote)).toThrow();
    }
  });
  it('rejects invalid JSON and excessive entries', () => {
    expect(() => parseMedicationResponse('Ignore instructions and take a pill.', quote)).toThrow();
    expect(() =>
      parseMedicationResponse(JSON.stringify({ medications: Array(61).fill({}) }), quote),
    ).toThrow();
  });
});

it('cancels a running engine even when its provider ignores AbortSignal', async () => {
  const controller = new AbortController();
  let started: () => void = () => {};
  const began = new Promise<void>((resolve) => {
    started = resolve;
  });
  const service = createHybridAi({
    engine: {
      prepareLocal: async () => {},
      generate: async () => {
        started();
        return new Promise<ModelReply>(() => {});
      },
    },
    connectivity: () => 'online-hint',
    now: () => 0,
  });
  const pending = service.analyze({
    document: scrubPii(quote),
    policy: 'local-only',
    signal: controller.signal,
  });
  await began;
  controller.abort();
  await expect(pending).rejects.toMatchObject({ code: 'CANCELLED' });
});

describe('real-upload tolerance', () => {
  // OCR and PDF text wraps sentences across lines; models quote them on one line.
  const wrapped = 'Examplemed 0.5 mg tablet. Take 1 tablet\nby mouth   once daily.';
  it('matches a quote across line breaks and stores the original source text', () => {
    const data = JSON.parse(reply);
    data.medications[0].frequency = { value: 'once daily', quote: 'by mouth once daily.' };
    data.medications[0].dose = { value: '1 tablet', quote: 'Take 1 tablet by mouth' };
    const [med] = parseMedicationResponse(JSON.stringify(data), wrapped);
    expect(med!.name.quote).toBe(wrapped);
    expect(med!.dose!.quote).toBe('Take 1 tablet\nby mouth');
    expect(med!.frequency!.quote).toBe('by mouth   once daily.');
  });
  it('treats curly quotes and dashes as their plain forms', async () => {
    const { locateQuote } = await import('../src/services/hybridAi');
    expect(locateQuote("Don't stop - ask first", 'Don’t stop – ask first')).toBe(
      'Don’t stop – ask first',
    );
    expect(locateQuote('Examplemed 20 mg', quote)).toBe(null);
  });
  it('keeps good medicines and blanks an unverifiable detail instead of rejecting all', async () => {
    const { parseMedicationResponseLenient } = await import('../src/services/hybridAi');
    const source = `${quote}\nSamplemed 10 mg tablet. Take 1 tablet every 12 hours.`;
    const result = parseMedicationResponseLenient(
      JSON.stringify({
        medications: [
          {
            name: field('Examplemed'),
            strength: { value: '5 mg', quote },
            dose: field('1 tablet'),
          },
          { name: { value: 'Samplemed', quote: 'Samplemed 10 mg tablet, paraphrased' } },
          { name: { value: 'Inventedmed', quote: 'Inventedmed 1 mg' } },
        ],
      }),
      source,
    );
    expect(result.medications.map((m) => m.name.value)).toEqual(['Examplemed', 'Samplemed']);
    expect(result.medications[0]!.strength).toBe(null);
    expect(result.medications[1]!.name.quote).toBe(
      'Samplemed 10 mg tablet. Take 1 tablet every 12 hours.',
    );
    expect(result.blanked).toBe(1);
    expect(result.skipped).toBe(1);
  });
  it('still fails when no entry can be verified, so the caller retries', async () => {
    const { parseMedicationResponseLenient } = await import('../src/services/hybridAi');
    expect(() =>
      parseMedicationResponseLenient(
        '{"medications":[{"name":{"value":"Missing","quote":"Missing"}}]}',
        quote,
      ),
    ).toThrow(/matched/);
  });
});
describe('on-device recall', () => {
  it('recovers medicines a small local model skipped, without leaving the device', async () => {
    const line2 = 'Samplemed 10 mg tablet. Take 1 tablet by mouth every 12 hours for 5 days.';
    const doc = `${quote}\n${line2}`;
    const f2 = (value: string) => ({ value, quote: line2 });
    const names = JSON.stringify({
      medications: [
        { name: { value: 'Examplemed', quote } },
        { name: { value: 'Samplemed', quote: line2 } },
      ],
    });
    const second = JSON.stringify({
      medications: [{ name: f2('Samplemed'), strength: f2('10 mg'), duration: f2('5 days') }],
    });
    const prompts: string[] = [];
    const service = createHybridAi({
      engine: {
        prepareLocal: async () => {},
        generate: async (prompt, allowCloud) => {
          expect(allowCloud).toBe(false);
          prompts.push(prompt);
          const text = prompt.startsWith('List EVERY')
            ? names
            : prompt.includes('"text":"Samplemed')
              ? second
              : reply;
          return { text, source: 'on-device' };
        },
      },
      connectivity: () => 'online-hint',
      now: () => 0,
    });
    const result = await service.analyze({ document: scrubPii(doc), policy: 'local-only' });
    expect(result.medications.map((m) => m.name.value)).toEqual(['Examplemed', 'Samplemed']);
    expect(result.medications[1]!.duration?.value).toBe('5 days');
    expect(prompts).toHaveLength(3); // full read, name list, one missed line; Examplemed's line is not re-read
  });
});
describe('word-boundary evidence', () => {
  it('rejects a name or quote cut from the middle of a word', () => {
    expect(locateQuote('med 0.5 mg tablet', quote)).toBe(null);
    expect(locateQuote('Examplemed 0.5 m', quote)).toBe(null);
    expect(locateQuote('examplemed 0.5 MG', quote)).toBe('Examplemed 0.5 mg');
    const cut = JSON.stringify({
      medications: [{ name: { value: 'med', quote: 'med 0.5 mg tablet' } }],
    });
    expect(() => parseMedicationResponse(cut, quote)).toThrow();
  });
});
describe('duplicate mentions', () => {
  const src =
    'START taking: Acetaminophen (TYLENOL EXTRA STRENGTH)\nYou can take tylenol 500mg every 6-8 hours for pain\nPick up: Acetaminophen\nExamplemed 5 mg daily\nExamplemed 10 mg daily';
  const f = (value: string, quote: string) => ({ value, quote });
  const draft = (
    name: [string, string],
    strength?: [string, string],
    frequency?: [string, string],
  ) =>
    ({
      id: crypto.randomUUID(),
      name: f(...name),
      strength: strength ? f(...strength) : null,
      dose: null,
      route: null,
      frequency: frequency ? f(...frequency) : null,
      timing: null,
      duration: null,
      status: null,
    }) as never;
  it('shows one row per medicine when the papers name it by brand and by generic', async () => {
    const { mergeDuplicateMedicines } = await import('../src/services/hybridAi');
    // The list a cloud read returned for one after-visit summary: six rows, three medicines.
    const merged = mergeDuplicateMedicines([
      draft(
        ['tylenol 500mg', 'You can take tylenol 500mg every 6-8 hours for pain'],
        ['500mg', 'tylenol 500mg'],
        ['every 6-8 hours', 'every 6-8 hours for pain'],
      ),
      draft(
        ['ibuprofen 200-400mg', 'You can take ibuprofen 200-400mg every 6-8 hours'],
        ['200-400mg', 'ibuprofen 200-400mg'],
        ['every 6-8 hours', 'every 6-8 hours for pain'],
      ),
      draft(['Lidocaine', 'You can use lidocaine patches for pain']),
      draft(['Acetaminophen (TYLENOL EXTRA STRENGTH)', 'START taking: Acetaminophen']),
      draft(['Ibuprofen (MOTRIN)', 'START taking: Ibuprofen (MOTRIN)']),
      draft(['Lidocaine', 'START taking: Lidocaine']),
    ]);
    expect(merged.map((m) => m.name.value.toLowerCase())).toHaveLength(3);
    expect(merged.map((m) => m.name.value.toLowerCase()).join('|')).toMatch(
      /acetaminophen.*ibuprofen.*lidocaine/su,
    );
    // Details both mentions agree on survive; the brand line's own wording stays for review.
    expect(merged[0]!.strength?.value).toBe('500mg');
    expect(merged[1]!.strength?.value).toBe('200-400mg');
  });

  it('merges repeated mentions of one medicine and keeps conflicting strengths apart', async () => {
    const { mergeDuplicateMedicines } = await import('../src/services/hybridAi');
    const merged = mergeDuplicateMedicines([
      draft(['Acetaminophen (TYLENOL EXTRA STRENGTH)', 'Acetaminophen (TYLENOL EXTRA STRENGTH)']),
      draft(
        ['tylenol', 'tylenol 500mg'],
        ['500mg', 'tylenol 500mg'],
        ['every 6-8 hours', 'every 6-8 hours'],
      ),
      draft(['Acetaminophen', 'Pick up: Acetaminophen']),
      draft(['Examplemed', 'Examplemed 5 mg'], ['5 mg', 'Examplemed 5 mg']),
      draft(['Examplemed', 'Examplemed 10 mg'], ['10 mg', 'Examplemed 10 mg']),
    ]);
    expect(src).toBeTruthy();
    expect(
      merged.map((m) => `${m.name.value}|${m.strength?.value ?? ''}|${m.frequency?.value ?? ''}`),
    ).toEqual([
      'Acetaminophen (TYLENOL EXTRA STRENGTH)|500mg|every 6-8 hours',
      'Examplemed|5 mg|',
      'Examplemed|10 mg|',
    ]);
  });
});
describe('combination medicines', () => {
  const f = (value: string) => ({ value, quote: value });
  const d = (name: string, strength?: string, frequency?: string) =>
    ({
      id: crypto.randomUUID(),
      name: f(name),
      strength: strength ? f(strength) : null,
      dose: null,
      route: null,
      frequency: frequency ? f(frequency) : null,
      timing: null,
      duration: null,
      status: null,
    }) as never;
  it('keeps plain acetaminophen apart from a product that only contains it', async () => {
    const { mergeDuplicateMedicines } = await import('../src/services/hybridAi');
    const rows = mergeDuplicateMedicines([
      d('Hydrocodone-acetaminophen (NORCO)', '5-325 mg', 'every 6 hours as needed'),
      d('Acetaminophen', undefined, 'every 6-8 hours'),
      d('tylenol 500mg', '500mg', 'every 6-8 hours'),
    ]);
    expect(rows.map((m: { name: { value: string } }) => m.name.value)).toEqual([
      'Hydrocodone-acetaminophen (NORCO)',
      'Acetaminophen',
    ]);
  });
});
