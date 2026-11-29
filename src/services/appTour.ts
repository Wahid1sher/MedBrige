export type TourRoute = 'overview' | 'documents' | 'privacy' | 'medicines' | 'caregivers';
export interface TourStep {
  id: string;
  route: TourRoute;
  target: string;
  chapter: string;
  title: string;
  description: string;
  note?: string;
  compactDescription?: string;
  compactNote?: string;
}
export const tourSteps: readonly TourStep[] = [
  {
    id: 'welcome',
    route: 'overview',
    target: '[data-tour="day-heading"]',
    chapter: 'WELCOME · 1 MINUTE',
    title: 'From discharge papers to a clear daily plan.',
    description:
      'MedBrige reads your hospital papers, finds your medicines and next steps, and keeps every detail linked to the original words.',
    note: 'This tour only looks around. It never uploads a file or runs AI.',
    compactDescription:
      'Turn your hospital papers into a clear daily plan, linked to the original words.',
    compactNote: 'Looking only. No files or AI.',
  },
  {
    id: 'add',
    route: 'overview',
    target: '[data-tour="start"]',
    chapter: 'STEP 1 · ADD YOUR PAPERS',
    title: 'Take a photo, or upload a PDF or Word file.',
    description:
      'Text is read on your device. Your name, date of birth, record number and phone are hidden before any AI sees it.',
    note: 'Gemini Nano reads it on this device when it can. The cloud is used only if you allow it, for that document.',
    compactDescription: 'Photo, PDF or Word. Read on your device, personal details hidden first.',
    compactNote: 'Cloud only with your OK.',
  },
  {
    id: 'medicines',
    route: 'medicines',
    target: '[data-tour="medicine-tabs"]',
    chapter: 'STEP 2 · CHECK YOUR MEDICINES',
    title: 'Check each medicine, one at a time.',
    description:
      'Open a medicine, compare it with the original wording, check the suggested times, then press Mark as checked. The next one opens for you.',
    note: 'Missing details stay blank. Nothing is guessed.',
    compactDescription: 'Compare with the original, check the times, then press Mark as checked.',
    compactNote: 'Missing details stay blank.',
  },
  {
    id: 'today',
    route: 'overview',
    target: '[data-tour="day-plan"]',
    chapter: 'STEP 3 · YOUR DAY',
    title: 'Checked medicines appear on your day.',
    description: 'Record each dose as you take it. Only medicines you have checked appear here.',
    note: 'For a missed dose or any doubt, follow the original instructions and ask your pharmacist.',
    compactDescription: 'Checked medicines appear here. Record each dose as you take it.',
    compactNote: 'Unsure? Ask your pharmacist.',
  },
  {
    id: 'next-steps',
    route: 'caregivers',
    target: '[data-tour="next-steps"]',
    chapter: 'STEP 4 · WHAT COMES NEXT',
    title: 'Warning signs, follow-ups and questions.',
    description:
      'MedBrige gathers when to get help, your follow-ups, where to pick up medicines and self-care advice, in your papers’ own words.',
    note: 'Add questions for your care team and print a summary for your GP.',
    compactDescription: 'When to get help, follow-ups and self-care, in your papers’ own words.',
    compactNote: 'Add questions for your care team.',
  },
  {
    id: 'finish',
    route: 'overview',
    target: '[data-tour="tour-launcher"]',
    chapter: 'YOU’RE READY',
    title: 'That’s it. Add your papers to begin.',
    description:
      'You can take this tour again any time from this button. Use fictional documents while MedBrige is a research preview.',
    note: 'MedBrige is not medical advice. In an emergency, call 911.',
    compactDescription: 'Take the tour again any time from this button.',
    compactNote: 'Not medical advice. Emergency: call 911.',
  },
];

export interface TourRect {
  left: number;
  top: number;
  width: number;
  height: number;
}
export interface TourViewport {
  width: number;
  height: number;
}
/** Scroll the document directly: inert targets cannot reliably use scrollIntoView. */
export function tourScrollDestination(
  target: TourRect,
  scrollTop: number,
  viewport: TourViewport,
  cardHeight: number,
): number {
  const desiredTop =
    viewport.width <= 1024
      ? Math.max(64, Math.min(96, viewport.height - cardHeight - target.height - 40))
      : Math.max(96, (viewport.height - target.height) / 2);
  return Math.max(0, scrollTop + target.top - desiredTop);
}
/** Never display a misleading sliver for an element entirely outside the viewport. */
export function clipTourTarget(target: TourRect, viewport: TourViewport): TourRect | null {
  if (
    target.top >= viewport.height ||
    target.top + target.height <= 0 ||
    target.left >= viewport.width ||
    target.left + target.width <= 0
  )
    return null;
  const left = Math.max(8, target.left - 6),
    top = Math.max(8, target.top - 6);
  const right = Math.min(viewport.width - 8, target.left + target.width + 6),
    bottom = Math.min(viewport.height - 8, target.top + target.height + 6);
  return right > left && bottom > top
    ? { left, top, width: right - left, height: bottom - top }
    : null;
}
export function placeTourCard(
  target: TourRect | null,
  viewport: TourViewport,
  card: { width: number; height: number },
) {
  const edge = 12,
    gap = 18;
  const clamp = (n: number, low: number, high: number) =>
    Math.max(low, Math.min(n, Math.max(low, high)));
  const centerX = (viewport.width - card.width) / 2;
  if (!target)
    return {
      left: clamp(centerX, edge, viewport.width - card.width - edge),
      top: clamp((viewport.height - card.height) / 2, edge, viewport.height - card.height - edge),
      side: 'center' as const,
    };
  if (viewport.width <= 1024) {
    const aboveBottomNav = target.top > viewport.height - 110;
    return {
      left: clamp(centerX, edge, viewport.width - card.width - edge),
      top: clamp(
        aboveBottomNav ? target.top - gap - card.height : viewport.height - card.height - edge,
        edge,
        viewport.height - card.height - edge,
      ),
      side: 'mobile' as const,
    };
  }
  const positions = [
    { left: target.left + target.width + gap, top: target.top, side: 'right' },
    { left: target.left, top: target.top + target.height + gap, side: 'bottom' },
    { left: target.left, top: target.top - card.height - gap, side: 'top' },
    { left: target.left - card.width - gap, top: target.top, side: 'left' },
  ] as const;
  const fits = positions.find(
    (p) =>
      p.left >= edge &&
      p.top >= edge &&
      p.left + card.width <= viewport.width - edge &&
      p.top + card.height <= viewport.height - edge,
  );
  const chosen = fits ?? positions[2];
  return {
    ...chosen,
    left: clamp(chosen.left, edge, viewport.width - card.width - edge),
    top: clamp(chosen.top, edge, viewport.height - card.height - edge),
  };
}
const TOUR_KEY = 'medbrige-tour-v1';
export function tourHasBeenSeen(): boolean {
  try {
    return localStorage.getItem(TOUR_KEY) !== null;
  } catch {
    return true;
  }
}
export function rememberTour(completed: boolean) {
  try {
    localStorage.setItem(TOUR_KEY, completed ? 'completed' : 'skipped');
  } catch {
    /* Replay remains available without storage. */
  }
}
