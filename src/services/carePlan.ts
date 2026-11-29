import { medicationFields, type MedicationDraft } from '../types/medication';
import { androidBridge, callNative } from './nativeBridge';
export interface PlanMedicine {
  id: string;
  name: string;
  strength: string;
  dose: string;
  frequency: string;
  timing: string;
  route?: string;
  duration?: string;
  status?: string;
  quote: string;
  times: string[];
  /** Times were suggested from "how often", not given by the care team. Cleared once edited. */
  suggested?: boolean;
  confirmed: boolean;
}
export interface CareSnapshot {
  version: 1;
  medicines: PlanMedicine[];
  questions: string[];
  checkins: Record<string, 'taken' | 'later'>;
}
export const emptySnapshot = (): CareSnapshot => ({
  version: 1,
  medicines: [],
  questions: [],
  checkins: {},
});
export function validateSnapshot(value: unknown): CareSnapshot {
  if (!value || typeof value !== 'object') throw new Error('Invalid care snapshot.');
  const v = value as Record<string, unknown>;
  if (
    v.version !== 1 ||
    !Array.isArray(v.medicines) ||
    v.medicines.length > 60 ||
    !Array.isArray(v.questions) ||
    v.questions.length > 100 ||
    !v.checkins ||
    typeof v.checkins !== 'object' ||
    Array.isArray(v.checkins)
  )
    throw new Error('Invalid care snapshot.');
  const ids = new Set<string>();
  const medicines = v.medicines.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid medicine entry.');
    const m = item as Record<string, unknown>;
    for (const key of ['route', 'duration', 'status'])
      if (m[key] !== undefined && (typeof m[key] !== 'string' || (m[key] as string).length > 5000))
        throw new Error('Invalid source detail.');
    for (const key of ['id', 'name', 'strength', 'dose', 'frequency', 'timing', 'quote'])
      if (typeof m[key] !== 'string' || (m[key] as string).length > 5000)
        throw new Error('Invalid medicine text.');
    if (
      typeof m.id !== 'string' ||
      !m.id ||
      m.id.length > 100 ||
      m.id.includes(':') ||
      !(m.name as string).trim() ||
      ids.has(m.id as string) ||
      typeof m.confirmed !== 'boolean' ||
      !Array.isArray(m.times) ||
      m.times.length > 8 ||
      m.times.some((t) => typeof t !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))
    )
      throw new Error('Invalid medicine or time.');
    ids.add(m.id as string);
    return {
      id: m.id as string,
      name: m.name as string,
      strength: m.strength as string,
      dose: m.dose as string,
      frequency: m.frequency as string,
      timing: m.timing as string,
      route: (m.route as string | undefined) ?? '',
      duration: (m.duration as string | undefined) ?? '',
      status: (m.status as string | undefined) ?? '',
      quote: m.quote as string,
      times: [...new Set(m.times as string[])].sort(),
      suggested: m.suggested === true,
      confirmed: m.confirmed,
    };
  });
  const questions = v.questions.map((q) => {
    if (typeof q !== 'string' || q.length > 2000) throw new Error('Invalid question.');
    return q;
  });
  const entries = Object.entries(v.checkins);
  if (
    entries.length > 10000 ||
    entries.some(([k, s]) => k.length > 200 || (s !== 'taken' && s !== 'later'))
  )
    throw new Error('Invalid check-in history.');
  return {
    version: 1,
    medicines,
    questions,
    checkins: Object.fromEntries(entries) as CareSnapshot['checkins'],
  };
}
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export const checkinKey = (id: string, time: string, day = localDay()) => `${day}:${id}:${time}`;
export function dueEntries(snapshot: CareSnapshot, day = localDay()) {
  return snapshot.medicines
    .filter((m) => m.confirmed)
    .flatMap((m) =>
      m.times.map((time) => ({
        medicine: m,
        time,
        key: checkinKey(m.id, time, day),
        status: snapshot.checkins[checkinKey(m.id, time, day)] ?? 'pending',
      })),
    )
    .sort((a, b) => a.time.localeCompare(b.time) || a.medicine.name.localeCompare(b.medicine.name));
}
const encode = (bytes: Uint8Array) => {
  let result = '';
  for (let i = 0; i < bytes.length; i += 8192)
    result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(result);
};
function decode(text: string) {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}
async function derive(password: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 250000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export async function encryptSnapshot(snapshot: CareSnapshot, password: string): Promise<string> {
  if (password.length < 10 || password.length > 200)
    throw new Error('Use a passphrase of 10–200 characters.');
  const data = validateSnapshot(snapshot),
    salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12)),
    key = await derive(password, salt);
  const plain = new TextEncoder().encode(JSON.stringify(data));
  if (plain.byteLength > 1000000)
    throw new Error('This care copy is too large. Remove old check-ins or split the plan.');
  const bytes = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('MedBrige-Care-v1') },
    key,
    plain,
  );
  return JSON.stringify({
    format: 'medbrige-care',
    version: 1,
    salt: encode(salt),
    iv: encode(iv),
    data: encode(new Uint8Array(bytes)),
  });
}
export async function decryptSnapshot(text: string, password: string): Promise<CareSnapshot> {
  try {
    if (text.length > 3000000 || password.length > 200) throw new Error();
    const p = JSON.parse(text);
    if (p.format !== 'medbrige-care' || p.version !== 1 || typeof p.data !== 'string')
      throw new Error();
    const salt = decode(p.salt),
      iv = decode(p.iv);
    if (salt.length !== 16 || iv.length !== 12) throw new Error();
    const key = await derive(password, salt);
    const bytes = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('MedBrige-Care-v1') },
      key,
      decode(p.data),
    );
    return validateSnapshot(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    throw new Error(
      'Could not unlock this file. Check the passphrase and file. Nothing was imported.',
    );
  }
}
export function downloadLocal(name: string, text: string, type = 'text/plain') {
  // Android WebView cannot download blob links; the app saves through the system file picker.
  if (androidBridge()) return void callNative('saveFile', { name, text, type }).catch(() => {});
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function handoffText(snapshot: CareSnapshot): string {
  const reviewed = snapshot.medicines.filter((m) => m.confirmed);
  return [
    'MedBrige · Care conversation sheet',
    'User-reviewed notes. Not a prescription or an interaction check.',
    '',
    ...reviewed.flatMap((m) => [
      `${m.name} ${m.strength}`.trim(),
      `Source dose: ${m.dose || 'Not stated'}`,
      `Source frequency: ${m.frequency || 'Not stated'}`,
      `Source route: ${m.route || 'Not stated'}`,
      `Source duration: ${m.duration || 'Not stated'}`,
      `Source status: ${m.status || 'Not stated'}`,
      `User-entered times: ${m.times.join(', ') || 'Not set'}`,
      `Original wording: ${m.quote}`,
      '',
    ]),
    'Questions for the care team',
    ...snapshot.questions.map((q) => `• ${q}`),
  ].join('\n');
}

/**
 * Everyday times for a "how often" instruction that gives no clock times. A fixed rule, not AI:
 * a range such as "every 6-8 hours" uses the longer gap (fewer doses). As-needed, stopped or
 * unclear instructions get no suggestion. The person can change every time.
 */
export function suggestTimes(frequency: string, timing = '', status = ''): string[] {
  const text = `${frequency} ${timing}`.toLowerCase();
  if (/as needed|\bprn\b|if needed|when needed/.test(text) || /stop|paused|hold/i.test(status))
    return [];
  const hours = /every\s+(\d+)(?:\s*(?:-|–|to|or)\s*(\d+))?\s*(?:hours?|hrs?|h)\b/.exec(text);
  const perDay = hours
    ? Math.min(4, Math.floor(24 / Number(hours[2] ?? hours[1])))
    : /four times|4 times|\bqid\b/.test(text)
      ? 4
      : /three times|3 times|\btid\b/.test(text)
        ? 3
        : /twice|two times|2 times|\bbid\b/.test(text)
          ? 2
          : /once|daily|every day|each day|\bqd\b|every morning|every night|at night|bedtime/.test(
                text,
              )
            ? 1
            : 0;
  if (perDay === 1) return [/night|bedtime|evening/.test(text) ? '21:00' : '08:00'];
  const plans: Record<number, string[]> = {
    2: ['08:00', '20:00'],
    3: ['08:00', '14:00', '20:00'],
    4: ['08:00', '12:00', '16:00', '20:00'],
  };
  return plans[perDay] ?? [];
}

/** The same medicine, however a document spelled it. */
function medicineKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b\d+\s*(mg|mcg|g|ml|iu|%)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Fold a newly read document into the plan already on screen.
 *
 * A medicine never appears twice: a match keeps the id, takes the facts the new document
 * states (strength, dose, how often, timing, status, source wording) and keeps the times the
 * person chose. When an instruction actually changed it is marked unconfirmed again. Medicines
 * from an earlier document stay where they are, so a second letter never wipes the first.
 */
export function mergePlanMedicines(
  current: PlanMedicine[],
  incoming: PlanMedicine[],
): PlanMedicine[] {
  const merged = [...current];
  const index = new Map<string, number>();
  merged.forEach((medicine, position) => {
    const key = medicineKey(medicine.name);
    if (key) index.set(key, position);
  });
  for (const next of incoming) {
    const key = medicineKey(next.name);
    if (!key) continue;
    const position = index.get(key);
    if (position === undefined) {
      index.set(key, merged.length);
      merged.push(next);
      continue;
    }
    const previous = merged[position]!;
    /*
     * Only a real change to the papers puts a medicine back in "To check". Wording that the
     * reader renders differently ("Twice daily" / "twice a day", a missing field, punctuation)
     * is the same instruction, so a medicine already checked stays checked.
     */
    const says = (value?: string) =>
      (value ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    const differs = (before?: string, after?: string) =>
      !!says(after) && says(before) !== says(after);
    const changed =
      differs(previous.strength, next.strength) ||
      differs(previous.dose, next.dose) ||
      differs(previous.frequency, next.frequency) ||
      differs(previous.timing, next.timing) ||
      differs(previous.status, next.status);
    const route = next.route || previous.route;
    const duration = next.duration || previous.duration;
    const status = differs(previous.status, next.status) ? next.status : previous.status;
    merged[position] = {
      ...previous,
      name: next.name || previous.name,
      /* The wording on screen only moves when the meaning moved. */
      strength: differs(previous.strength, next.strength) ? next.strength : previous.strength,
      dose: differs(previous.dose, next.dose) ? next.dose : previous.dose,
      frequency: differs(previous.frequency, next.frequency) ? next.frequency : previous.frequency,
      timing: differs(previous.timing, next.timing) ? next.timing : previous.timing,
      quote: changed ? next.quote || previous.quote : previous.quote,
      times: previous.times.length ? previous.times : next.times,
      ...(route ? { route } : {}),
      ...(duration ? { duration } : {}),
      ...(status ? { status } : {}),
      ...(previous.suggested === undefined && next.suggested !== undefined
        ? { suggested: next.suggested }
        : previous.suggested === undefined
          ? {}
          : { suggested: previous.suggested }),
      confirmed: changed ? false : previous.confirmed,
    };
  }
  return merged;
}

export function draftToPlan(m: MedicationDraft): PlanMedicine {
  const times = suggestTimes(
    m.frequency?.value ?? '',
    m.timing?.value ?? '',
    m.status?.value ?? '',
  );
  return {
    id: m.id,
    name: m.name.value,
    strength: m.strength?.value ?? '',
    dose: m.dose?.value ?? '',
    frequency: m.frequency?.value ?? '',
    timing: m.timing?.value ?? '',
    route: m.route?.value ?? '',
    duration: m.duration?.value ?? '',
    status: m.status?.value ?? '',
    quote: [
      ...new Set(medicationFields.map((key) => m[key]?.quote).filter((q): q is string => !!q)),
    ].join('\n'),
    times,
    suggested: times.length > 0,
    confirmed: false,
  };
}
