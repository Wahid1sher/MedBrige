import { draftToPlan } from '../src/services/carePlan';
import { parseMedicationResponse } from '../src/services/hybridAi';
import { describe, it, expect } from 'vitest';
import {
  encryptSnapshot,
  decryptSnapshot,
  emptySnapshot,
  validateSnapshot,
  dueEntries,
  handoffText,
  localDay,
  type CareSnapshot,
  type PlanMedicine,
} from '../src/services/carePlan';
const snapshot = (): CareSnapshot => ({
  ...emptySnapshot(),
  medicines: [
    {
      id: 'reviewed-1',
      name: 'Examplemed',
      strength: '0.5 mg',
      dose: '1 tablet',
      frequency: 'once daily',
      timing: '',
      route: 'by mouth',
      duration: '5 days',
      status: 'Continue',
      quote: 'Examplemed 0.5 mg. Take 1 tablet once daily.',
      times: ['14:00', '08:00'],
      confirmed: true,
    },
    {
      id: 'draft-1',
      name: 'Unreviewed private entry',
      strength: '',
      dose: '',
      frequency: '',
      timing: '',
      quote: 'Draft only',
      times: ['09:00'],
      confirmed: false,
    },
  ],
  questions: ['Which time did my pharmacist confirm?'],
  checkins: { '2026-11-15:reviewed-1:08:00': 'taken' },
});
describe('encrypted care handoff', () => {
  it('round-trips locally without putting care text in the saved payload', async () => {
    const text = await encryptSnapshot(snapshot(), 'a sufficiently long passphrase');
    expect(text).not.toContain('Examplemed');
    expect(text).not.toContain('pharmacist');
    expect(await decryptSnapshot(text, 'a sufficiently long passphrase')).toEqual(
      validateSnapshot(snapshot()),
    );
  });
  it('uses a different salt and nonce for every copy', async () => {
    const a = JSON.parse(await encryptSnapshot(snapshot(), 'a sufficiently long passphrase')),
      b = JSON.parse(await encryptSnapshot(snapshot(), 'a sufficiently long passphrase'));
    expect(a.iv).not.toBe(b.iv);
    expect(a.salt).not.toBe(b.salt);
    expect(a.data).not.toBe(b.data);
  });
  it('rejects wrong passwords and edited ciphertext without returning partial data', async () => {
    const text = await encryptSnapshot(snapshot(), 'a sufficiently long passphrase');
    await expect(decryptSnapshot(text, 'the wrong passphrase')).rejects.toThrow(
      'Nothing was imported',
    );
    const payload = JSON.parse(text);
    payload.data = 'AAAA' + payload.data.slice(4);
    await expect(
      decryptSnapshot(JSON.stringify(payload), 'a sufficiently long passphrase'),
    ).rejects.toThrow();
  });
  it('rejects short passwords and unbounded imports', async () => {
    await expect(encryptSnapshot(snapshot(), 'short')).rejects.toThrow('10–200');
    await expect(decryptSnapshot('x'.repeat(3000001), 'test passphrase')).rejects.toThrow();
  });
  it('validates schedule times, duplicate IDs and malicious shapes', () => {
    expect(() =>
      validateSnapshot({
        ...snapshot(),
        medicines: [{ ...snapshot().medicines[0], times: ['25:99'] }],
      }),
    ).toThrow();
    expect(() =>
      validateSnapshot({
        ...snapshot(),
        medicines: [snapshot().medicines[0], snapshot().medicines[0]],
      }),
    ).toThrow();
    expect(() => validateSnapshot({ ...snapshot(), checkins: [] })).toThrow();
  });
});
describe('review-bound personal log', () => {
  it('shows only reviewed entries, orders times and uses the selected local day', () => {
    const entries = dueEntries(validateSnapshot(snapshot()), '2026-11-15');
    expect(entries.map((e) => e.time)).toEqual(['08:00', '14:00']);
    expect(entries[0]?.status).toBe('taken');
    expect(dueEntries(snapshot(), '2026-11-16')[0]?.status).toBe('pending');
    expect(localDay(new Date(2026, 10, 15, 0, 2))).toBe('2026-11-15');
  });
  it('does not invent times from a frequency', () => {
    const s = snapshot();
    s.medicines[0]!.times = [];
    expect(dueEntries(s)).toHaveLength(0);
  });
  it('excludes unreviewed medicines from a caregiver conversation sheet', () => {
    const text = handoffText(snapshot());
    expect(text).toContain('Examplemed');
    expect(text).not.toContain('Unreviewed private entry');
    expect(text).toContain('Not a prescription');
    expect(text).toContain('pharmacist');
    expect(text).toContain('Source duration: 5 days');
    expect(text).toContain('Source status: Continue');
  });
});

it('retains route, duration and stop/continue wording when creating a review plan', () => {
  const quote = 'Examplemed 0.5 mg. Take 1 tablet by mouth once daily for 5 days. Stop.';
  const f = (value: string) => ({ value, quote });
  const [draft] = parseMedicationResponse(
    JSON.stringify({
      medications: [
        {
          name: f('Examplemed'),
          strength: f('0.5 mg'),
          dose: f('1 tablet'),
          route: f('by mouth'),
          frequency: f('once daily'),
          duration: f('5 days'),
          status: f('Stop'),
        },
      ],
    }),
    quote,
  );
  expect(draftToPlan(draft!)).toMatchObject({
    route: 'by mouth',
    duration: '5 days',
    status: 'Stop',
    times: [],
    confirmed: false,
  });
});

describe('suggested times', () => {
  it('suggests everyday times from how often, using the longer gap for a range', async () => {
    const { suggestTimes } = await import('../src/services/carePlan');
    expect(suggestTimes('once daily')).toEqual(['08:00']);
    expect(suggestTimes('every 12 hours')).toEqual(['08:00', '20:00']);
    expect(suggestTimes('every 6-8 hours')).toEqual(['08:00', '14:00', '20:00']);
    expect(suggestTimes('every 6 hours')).toEqual(['08:00', '12:00', '16:00', '20:00']);
    expect(suggestTimes('at bedtime')).toEqual(['21:00']);
    expect(suggestTimes('every 6 hours as needed for pain')).toEqual([]);
    expect(suggestTimes('once daily', '', 'Stop')).toEqual([]);
    expect(suggestTimes('')).toEqual([]);
  });
});

describe('merging a new document into the plan', () => {
  const medicine = (over: Partial<PlanMedicine> = {}): PlanMedicine => ({
    id: 'm-1',
    name: 'Metformin',
    strength: '500 mg',
    dose: '1 tablet',
    frequency: 'twice daily',
    timing: 'with meals',
    quote: 'Metformin 500 mg twice daily.',
    times: ['08:00', '20:00'],
    confirmed: true,
    ...over,
  });

  it('updates the same medicine instead of listing it twice', async () => {
    const { mergePlanMedicines } = await import('../src/services/carePlan');
    const merged = mergePlanMedicines(
      [medicine()],
      [medicine({ id: 'm-2', strength: '850 mg', quote: 'Metformin 850 mg twice daily.' })],
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ id: 'm-1', strength: '850 mg', times: ['08:00', '20:00'] });
    // The instruction changed, so it needs checking again.
    expect(merged[0]!.confirmed).toBe(false);
  });

  it('keeps a checked medicine checked when the same papers are read again', async () => {
    const { mergePlanMedicines } = await import('../src/services/carePlan');
    // Same instruction, worded or spelled a little differently by a second read.
    const merged = mergePlanMedicines(
      [medicine()],
      [medicine({ id: 'm-2', frequency: 'Twice daily.', dose: '', strength: '500 mg' })],
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({
      confirmed: true,
      frequency: 'twice daily',
      dose: '1 tablet',
    });
  });

  it('asks for a new check when the papers really changed the medicine', async () => {
    const { mergePlanMedicines } = await import('../src/services/carePlan');
    const merged = mergePlanMedicines(
      [medicine()],
      [medicine({ id: 'm-2', frequency: 'once daily' })],
    );
    expect(merged[0]).toMatchObject({ confirmed: false, frequency: 'once daily' });
  });

  it('keeps medicines from an earlier letter and adds the new one', async () => {
    const { mergePlanMedicines } = await import('../src/services/carePlan');
    const merged = mergePlanMedicines(
      [medicine()],
      [medicine({ id: 'm-3', name: 'Lisinopril', strength: '10 mg' })],
    );
    expect(merged.map((m) => m.name)).toEqual(['Metformin', 'Lisinopril']);
  });

  it('ignores the same medicine repeated inside one document', async () => {
    const { mergePlanMedicines } = await import('../src/services/carePlan');
    const merged = mergePlanMedicines([], [medicine(), medicine({ id: 'm-9' })]);
    expect(merged).toHaveLength(1);
  });
});
