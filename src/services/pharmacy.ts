/**
 * The pharmacy named in a document.
 *
 * MedBrige never sends a prescription anywhere: this only reads the pharmacy the papers
 * mention so the person can call it or get directions. Nothing is transmitted.
 */
export interface Pharmacy {
  name: string;
  address?: string;
  phone?: string;
  hours?: string;
}

/** A clearly fictional pharmacy for the example plan. */
export const examplePharmacy: Pharmacy = {
  name: 'Rosewood Pharmacy',
  address: '118 Maple Street, Springfield',
  phone: '(555) 010-3344',
  hours: 'Mon–Fri 9:00–18:00 · Sat 9:00–13:00',
};

const phonePattern = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}/;
const pharmacyWord = /\bpharmac(?:y|ist|ies)\b|\bfarmacia\b|\bdrug\s?store\b/i;
const streetWords =
  /\b(?:street|st\.?|avenue|ave\.?|boulevard|blvd\.?|road|rd\.?|drive|dr\.?|lane|ln\.?|way|parkway|pkwy\.?|court|ct\.?|place|pl\.?|highway|hwy\.?)\b/i;
const looksLikeContact = (line: string) =>
  phonePattern.test(line) ||
  /^\s*(?:address|phone|telephone|tel|fax|ph|fx|direcci[óo]n|tel[ée]fono)\b\s*[:.]?\s*/i.test(
    line,
  ) ||
  streetWords.test(line) ||
  /\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/.test(line);
// Another person's details are never treated as the pharmacy's.
const looksLikeSomeoneElse =
  /\b(?:patient|home|my|cell|mobile|emergency|contact|guardian|spouse|caregiver|family|relative|next of kin|parent|mother|father|wife|husband|son|daughter|partner|friend)\b/i;

/** Digits only, so `tel:` links work on phones. */
export function telHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  return `tel:${digits.length === 10 ? `+1${digits}` : digits}`;
}

/** A map search for the pharmacy, opened in a new tab. */
export function mapsHref(pharmacy: Pharmacy) {
  const query = [pharmacy.name, pharmacy.address].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * The pharmacy's own address and phone lines. Privacy redaction leaves these alone: they are a
 * public business, and they are what the call and directions buttons need.
 */
export function pharmacyContactRanges(text: string): { start: number; end: number }[] {
  const lines: { start: number; end: number; text: string }[] = [];
  let start = 0;
  for (const raw of text.split('\n')) {
    lines.push({ start, end: start + raw.length, text: raw.replace(/\r$/, '') });
    start += raw.length + 1;
  }
  const ranges: { start: number; end: number }[] = [];
  // Every mention counts: a document can hold several papers, each naming a pharmacy.
  lines.forEach((line, mention) => {
    const at = line.text.search(pharmacyWord);
    if (at < 0) return;
    // Only the pharmacy part of this line: a patient phone before it, or another person's
    // details after it, are still masked.
    const rest = line.text.slice(at);
    const other = rest.search(looksLikeSomeoneElse);
    ranges.push({
      start: line.start + at,
      end: line.start + at + (other < 0 ? rest.length : other),
    });
    // The address and phone usually follow the pharmacy name within a few lines, with the drug
    // list in between. Blank lines separate, they do not end the block; two other lines do.
    let misses = 0;
    for (let i = mention + 1; i < Math.min(lines.length, mention + 9); i++) {
      const next = lines[i]!;
      if (!next.text.trim()) continue;
      if (looksLikeContact(next.text) && !looksLikeSomeoneElse.test(next.text)) {
        ranges.push({ start: next.start, end: next.end });
        misses = 0;
        continue;
      }
      misses++;
      if (misses >= 2) break;
    }
  });
  return ranges;
}

/** Find the pharmacy the papers name, with its own address and phone — never the clinic's. */
export function findPharmacy(text: string): Pharmacy | null {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const mention = lines.findIndex((line) => pharmacyWord.test(line));
  if (mention < 0) return null;
  const window = lines.slice(mention, mention + 10);
  const line = lines[mention]!;

  // "Pick up these medications at Walmart Pharmacy" / "Pharmacy: Rosewood Pharmacy".
  const named = line.match(
    /(\p{Lu}[\p{L}&'’.-]*(?:[ \t]+\p{Lu}[\p{L}&'’.-]*){0,4})[ \t]+(Pharmac(?:y|ist)|Farmacia|Drug\s?store)/u,
  );
  const labelled = line.match(/pharmac(?:y|ist)\s*[:\-–]\s*(\p{Lu}[^,;]+)/iu);
  const name = (named ? `${named[1]} ${named[2]}` : labelled?.[1])?.trim();

  const addressLine = window.find((value) => /^\s*address\b\s*[:.]?\s*\S/i.test(value));
  let address = addressLine?.replace(/^\s*address\b\s*[:.]?\s*/i, '').trim();

  /* The street type is often pushed onto the next line: "10655 FOLSOM" + "BLVD, …". */
  const finishOf = (value: string) =>
    /^\s*(?:BLVD|AVE|AVENUE|ST|RD|DR|LN|WAY|CT|PL|PKWY|STE|BLVD\.|ST\.)\b/i.test(value)
      ? value.split(/[,;]/)[0]!.replace(phonePattern, '').trim()
      : '';
  if (!address) {
    // A plain street line in the pharmacy's block, e.g. "10655 FOLSOM BLVD, RANCHO CORDOVA CA 95670".
    const at = window.findIndex(
      (value) =>
        /^\d{1,6}\s+\S/u.test(value.trim()) &&
        !phonePattern.test(value) &&
        (streetWords.test(value) || /\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/u.test(value)),
    );
    if (at >= 0) {
      const clean = window[at]!.replace(/\s+/g, ' ').trim();
      const finish = finishOf(window[at + 1] ?? '');
      address = finish ? `${clean} ${finish}` : clean;
    }
  }
  if (!address) {
    // "2457 - RANCHO CORDOVA, CA - 10655 FOLSOM BLVD, 916-361-0515 PH …": the street part.
    const segment = line
      .split(/\s+[-–]\s+/)
      .map((part) =>
        part
          .replace(phonePattern, '')
          .replace(/[,;\s]+$/, '')
          .trim(),
      )
      .find((part) => /^\d{2,6}\s+\p{Lu}/u.test(part) && part.length > 6);
    if (segment) {
      const finish = finishOf(lines[mention + 1] ?? '');
      address = finish ? `${segment} ${finish}` : segment;
    }
  }

  const phoneLine = window.find((value) =>
    /^\s*(?:phone|telephone|tel|ph)\b\s*[:.]?\s*.*\d/i.test(value),
  );
  let phone = phoneLine?.match(phonePattern)?.[0];
  if (!phone) {
    // Never the fax number: skip any line that marks its number as FX/fax.
    for (const value of window) {
      if (/\b(?:fx|fax)\b/i.test(value) && !/\b(?:ph|phone|tel)\b/i.test(value)) continue;
      const match = value.match(phonePattern);
      if (match) {
        phone = match[0];
        break;
      }
    }
  }

  const hours = window.find((value) =>
    /\b(?:mon|tue|wed|thu|fri|sat|sun|lun|mar|mié|jue|vie|sáb|dom)\b.*\d/i.test(value),
  );

  if (!name && !address && !phone) return null;
  return {
    name: name || 'Your pharmacy',
    ...(address ? { address: address.replace(/[,;.\s]+$/, '') } : {}),
    ...(phone ? { phone } : {}),
    ...(hours && hours !== line ? { hours } : {}),
  };
}
