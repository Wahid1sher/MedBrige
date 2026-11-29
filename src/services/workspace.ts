import {
  dueEntries,
  emptySnapshot,
  localDay,
  type CareSnapshot,
  type PlanMedicine,
} from './carePlan';

/** Never invent a past day's expected doses from today's medicine list. */
export function recordedEntries(snapshot: CareSnapshot, day: string, today = localDay()) {
  const entries = dueEntries(snapshot, day);
  return day === today
    ? entries
    : entries.filter((entry) => Object.hasOwn(snapshot.checkins, entry.key));
}

export const dayParts = ['Morning', 'Midday', 'Evening', 'Night'] as const;
export type DayPart = (typeof dayParts)[number];
export function dayPart(time: string): DayPart {
  const hour = Number(time.slice(0, 2));
  return hour >= 6 && hour < 12
    ? 'Morning'
    : hour < 17 && hour >= 12
      ? 'Midday'
      : hour >= 17 && hour < 21
        ? 'Evening'
        : 'Night';
}
export function recentDays(now = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i, 12);
    return { key: localDay(date), date };
  });
}
export function exampleSnapshot(): CareSnapshot {
  const make = (
    id: string,
    name: string,
    strength: string,
    times: string[],
    status = 'Continue',
  ): PlanMedicine => ({
    id,
    name,
    strength,
    times,
    status,
    confirmed: true,
    dose: '1 tablet',
    frequency: times.length === 2 ? 'Twice daily' : 'Once daily',
    timing: 'Fictional example times',
    quote: `FICTIONAL EXAMPLE: ${name} ${strength}. Take 1 tablet ${times.length === 2 ? 'twice daily' : 'once daily'}. Status: ${status}.`,
  });
  return {
    ...emptySnapshot(),
    medicines: [
      make('demo-metformin', 'Metformin', '500 mg', ['08:00', '13:00']),
      make('demo-lisinopril', 'Lisinopril', '10 mg', ['08:00']),
      make('demo-atorvastatin', 'Atorvastatin', '20 mg', ['18:30']),
      {
        ...make('demo-paracetamol', 'Paracetamol', '500 mg', [], 'As needed'),
        frequency: 'As needed',
        confirmed: false,
      },
      {
        ...make('demo-warfarin', 'Warfarin', '2 mg', [], 'Paused in fictional source'),
        confirmed: false,
      },
    ],
    questions: [
      'Can we review my current medicine list together?',
      'Who should I contact if the written instructions are unclear?',
    ],
    checkins: {
      [`${localDay()}:demo-metformin:08:00`]: 'taken',
      [`${localDay()}:demo-lisinopril:08:00`]: 'taken',
    },
  };
}
/** What a document calls itself, guessed from its own words instead of "Current document". */
const documentKinds: [RegExp, string][] = [
  [/discharge|alta hospitalaria|hospital letter/i, 'Discharge summary'],
  [/laborator|\blabs?\b|blood work|urine|an[aá]lisis/i, 'Lab results'],
  [/prescription|pharmacy|receta|farmacia/i, 'Pharmacy printout'],
  [/radiology|imaging|\bx-ray\b|\bct\b|\bmri\b|ecograf/i, 'Imaging report'],
  [/referral|derivaci[oó]n/i, 'Referral letter'],
  [/clinic|consultation|visit note|consulta/i, 'Clinic visit note'],
];
/** Sentence case, so an ALL-CAPS heading reads like a name rather than a shout. */
function tidyTitle(heading: string): string {
  const cleaned = heading
    .replace(/[:.;]+$/, '')
    .trim()
    .slice(0, 60);
  return cleaned === cleaned.toUpperCase() && cleaned.length > 3
    ? cleaned.toLowerCase().replace(/^\p{L}/u, (c) => c.toUpperCase())
    : cleaned;
}
/** A short, plain name for an uploaded document: its own heading, or the kind we recognise. */
export function documentTitle(text: string): string {
  const first = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
  const isHeading =
    !!first &&
    first.length >= 4 &&
    first.length <= 60 &&
    first.split(/\s+/).length <= 8 &&
    !/\d{3,}/.test(first) &&
    !first.includes(':');
  if (isHeading) return tidyTitle(first);
  const kind = documentKinds.find(([pattern]) => pattern.test(text.slice(0, 600)))?.[1];
  return kind ? tidyTitle(kind) : 'Uploaded document';
}
/** The first sentences of a document, for the panel beside the list. */
export function documentExcerpt(text: string, limit = 260): string {
  /* The heading already titles the panel; the excerpt starts with the first real line. */
  const body = text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .slice(1)
    .join(' ');
  const clean = (body || text).replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return end > 120 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}
export interface SessionDocument {
  id: string;
  title: string;
  text: string;
  savedAt: string;
  redactions: number;
  source: 'Session' | 'Example';
}
export const exampleDocuments: SessionDocument[] = [
  [
    'Discharge summary',
    'A fictional hospital discharge letter. The medicine list needs a review with the care team.',
  ],
  [
    'Lab results',
    'Fictional laboratory report. No lab interpretation is performed in this prototype.',
  ],
  [
    'Cardiology visit note',
    'Fictional clinic note. Keep the original instructions available for your next appointment.',
  ],
].map(([title, text], i) => ({
  id: `example-${i}`,
  title: title!,
  text: text!,
  savedAt: 'Fictional example',
  redactions: 0,
  source: 'Example',
}));
