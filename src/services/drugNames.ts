/**
 * One name per medicine.
 *
 * Discharge papers name the same drug several ways: the instruction line says "tylenol 500mg",
 * the start list says "Acetaminophen (TYLENOL EXTRA STRENGTH)", the pharmacy list says
 * "Acetaminophen". All three are one medicine, so they get one key and never appear twice.
 * Shared by the cloud/device extraction and by the care plan, so both behave the same.
 */
const brands: Record<string, string> = {
  tylenol: 'acetaminophen',
  paracetamol: 'acetaminophen',
  motrin: 'ibuprofen',
  advil: 'ibuprofen',
  aleve: 'naproxen',
  coumadin: 'warfarin',
  glucophage: 'metformin',
  lipitor: 'atorvastatin',
  norvasc: 'amlodipine',
  zocor: 'simvastatin',
  lopressor: 'metoprolol',
  cozaar: 'losartan',
  neurontin: 'gabapentin',
  zoloft: 'sertraline',
  lexapro: 'escitalopram',
  prozac: 'fluoxetine',
  synthroid: 'levothyroxine',
  prilosec: 'omeprazole',
  protonix: 'pantoprazole',
  claritin: 'loratadine',
  zyrtec: 'cetirizine',
  benadryl: 'diphenhydramine',
  deltasone: 'prednisone',
  microzide: 'hydrochlorothiazide',
  zestril: 'lisinopril',
  ecotrin: 'aspirin',
  lasix: 'furosemide',
  flagyl: 'metronidazole',
  bactrim: 'sulfamethoxazole',
  amoxil: 'amoxicillin',
};

/** Words that describe the form or the amount, not which medicine it is. */
const filler =
  /^(?:mg|mcg|g|gm|ml|iu|units?|tabs?|tablets?|caps?|capsules?|pills?|patches?|patch|cream|ointment|solution|syrup|suspension|drops?|spray|inhaler|er|xr|sr|cr|ir|hcl|sodium|potassium)$/u;

/**
 * The drug behind a name, lowercase: brand names become the generic, amounts and forms drop
 * away, brackets are ignored. "Tylenol 500 mg" and "Acetaminophen (TYLENOL EXTRA STRENGTH)" are
 * both "acetaminophen"; "Lidocaine patch" and "Lidocaine" are both "lidocaine".
 */
export function drugKey(name: string): string {
  const words = name
    .replace(/\(.*?\)/gu, ' ')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .filter((word) => !/^\d/u.test(word))
    .filter((word) => !filler.test(word))
    .map((word) => brands[word] ?? word);
  return [...new Set(words)].join(' ');
}

/** True when both names describe the same medicine. */
export function sameMedicine(a: string, b: string): boolean {
  const left = drugKey(a);
  const right = drugKey(b);
  if (!left || !right) return false;
  return left === right;
}
