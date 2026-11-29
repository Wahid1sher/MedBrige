import { drugKey, sameMedicine } from '../src/services/drugNames';
import { describe, it, expect } from 'vitest';

describe('drug name key', () => {
  it('treats a brand and its generic as one medicine', () => {
    expect(drugKey('tylenol 500mg')).toBe('acetaminophen');
    expect(drugKey('Acetaminophen (TYLENOL EXTRA STRENGTH)')).toBe('acetaminophen');
    expect(sameMedicine('Tylenol', 'Acetaminophen')).toBe(true);
    expect(sameMedicine('Motrin', 'Ibuprofen (MOTRIN)')).toBe(true);
  });

  it('ignores amounts, forms and capitals', () => {
    expect(drugKey('Lidocaine patches')).toBe('lidocaine');
    expect(drugKey('LIDOCAINE 5% patch')).toBe('lidocaine');
    expect(drugKey('Metformin 500 mg tablet')).toBe('metformin');
    expect(sameMedicine('metformin 1000 MG', 'Metformin')).toBe(true);
  });

  it('keeps different medicines apart', () => {
    expect(sameMedicine('Metformin', 'Lisinopril')).toBe(false);
    expect(sameMedicine('Ibuprofen', 'Acetaminophen')).toBe(false);
    expect(sameMedicine('Lidocaine', 'Lisinopril')).toBe(false);
    expect(drugKey('')).toBe('');
    expect(sameMedicine('', '')).toBe(false);
  });
});
