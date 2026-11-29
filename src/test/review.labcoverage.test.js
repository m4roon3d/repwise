import { describe, expect, it } from 'vitest';
import { analyzeLabs, matchMarker, sanitizeLabs, toCanonical, groupResults } from '../services/labs';
import { LAB_REPORT_SCHEMA } from '../services/coach/schemas';

describe('blood report coverage', () => {
  it('recognises a full-body panel instead of leaving it unassessed', () => {
    const names = [
      ['RBC Count', 'mill/cu.mm'], ['Packed Cell Volume (PCV)', '%'], ['MCV', 'fL'], ['MCH', 'pg'], ['MCHC', 'g/dL'], ['RDW-CV', '%'],
      ['Total Leucocyte Count', 'cells/cumm'], ['Neutrophils', '%'], ['Lymphocytes', '%'], ['Monocytes', '%'], ['Eosinophils', '%'], ['Basophils', '%'],
      ['Platelet Count', 'lakhs/cumm'], ['ESR', 'mm/hr'], ['Bilirubin Total', 'mg/dL'], ['Bilirubin Direct', 'mg/dL'], ['Bilirubin Indirect', 'mg/dL'],
      ['SGOT (AST)', 'U/L'], ['SGPT (ALT)', 'U/L'], ['Alkaline Phosphatase', 'U/L'], ['GGT', 'U/L'], ['Total Protein', 'g/dL'], ['Albumin', 'g/dL'],
      ['Globulin', 'g/dL'], ['Blood Urea', 'mg/dL'], ['BUN', 'mg/dL'], ['Uric Acid', 'mg/dL'], ['eGFR', 'mL/min/1.73m2'], ['Calcium', 'mg/dL'],
      ['Sodium', 'mmol/L'], ['Potassium', 'mmol/L'], ['Chloride', 'mmol/L'], ['Total T3', 'ng/dL'], ['Total T4', 'µg/dL'], ['Iron', 'µg/dL'],
      ['TIBC', 'µg/dL'], ['Transferrin Saturation', '%'], ['Folic Acid', 'ng/mL'], ['Homocysteine', 'µmol/L'],
    ];
    const unmatched = names.filter(([n, u]) => !matchMarker(n, u)).map(([n]) => n);
    expect(unmatched).toEqual([]);
  });

  it('does not confuse look-alike names', () => {
    expect(matchMarker('Mean Corpuscular Hemoglobin')).toBe('mch');
    expect(matchMarker('Mean Corpuscular Hemoglobin Concentration')).toBe('mchc');
    expect(matchMarker('Hemoglobin A1c')).toBe('hba1c');
    expect(matchMarker('Urine Creatinine')).toBeNull();
    expect(matchMarker('Vitamin K')).toBeNull();
    expect(matchMarker('Platelet Distribution Width')).toBeNull();
    expect(matchMarker('RDW-SD')).toBeNull();
    expect(matchMarker('UIBC')).toBeNull();
    expect(matchMarker('Neutrophils', 'cells/cumm')).toBe('neutrophils_abs');
    expect(matchMarker('Absolute Lymphocyte Count', '10^3/µL')).toBe('lymphocytes_abs');
  });

  it('reads Indian cell-count units', () => {
    expect(toCanonical('wbc', 7200, 'cells/cu.mm')).toBe(7.2);
    expect(toCanonical('platelets', 2.4, 'lakhs/cumm')).toBe(240);
    expect(toCanonical('platelets', 240000, '/µL')).toBe(240);
    expect(toCanonical('wbc', 6.5, 'x 10³ / µL')).toBe(6.5);
  });

  it("uses the lab's printed range for tests the app does not know", () => {
    const labs = sanitizeLabs({
      markers: [
        { name: 'Lipoprotein (a)', value: 45, unit: 'mg/dL', ref_high: 30 },
        { name: 'VLDL', value: 28, unit: 'mg/dL', ref_low: 5, ref_high: 40 },
        { name: 'Insulin', value: 9, unit: 'µIU/mL' },
        { name: 'Bad range', value: 9, unit: 'x', ref_low: 10, ref_high: 2 },
      ],
    });
    expect(labs.markers[0]).toMatchObject({ refHigh: 30 });
    expect(labs.markers[3].refLow).toBeUndefined();
    const { results, flagged } = analyzeLabs(labs, 'male');
    expect(results.map((r) => r.status)).toEqual(['high', 'normal', 'unknown', 'unknown']);
    expect(results[0]).toMatchObject({ rangeSource: 'lab', range: { low: 0, high: 30 } });
    expect(flagged).toHaveLength(1);
    expect(groupResults(flagged)[0].id).toBe('other');
  });

  it("falls back to the lab range when a known test uses a unit the app can't convert", () => {
    const { results } = analyzeLabs({ markers: [{ name: 'ALT', value: 0.9, unit: 'µkat/L', refHigh: 0.6 }] }, 'male');
    expect(results[0]).toMatchObject({ id: 'alt', status: 'high', rangeSource: 'lab', canonicalUnit: 'µkat/L' });
  });

  it('keeps old saved reports (no stored id, no ranges) working with the new catalogue', () => {
    const { results } = analyzeLabs({ markers: [{ id: null, name: 'SGPT', value: 60, unit: 'U/L' }, { id: null, name: 'Uric Acid', value: 7.8, unit: 'mg/dL' }] }, 'male');
    expect(results.map((r) => [r.id, r.status])).toEqual([['alt', 'high'], ['uric_acid', 'high']]);
  });

  it('asks Gemini for the printed range', () => {
    expect(Object.keys(LAB_REPORT_SCHEMA.properties.markers.items.properties)).toEqual(expect.arrayContaining(['ref_low', 'ref_high']));
  });

  it('keeps long reports (over 60 lines)', () => {
    const markers = Array.from({ length: 90 }, (_, i) => ({ name: `Test ${i}`, value: i, unit: '' }));
    expect(sanitizeLabs({ markers }).markers).toHaveLength(90);
  });
});
