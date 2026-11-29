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
    expect(matchMarker('Vitamin K')).toBe('vitamin_k');
    expect(matchMarker('Free Testosterone')).toBeNull();
    expect(matchMarker('Platelet Distribution Width')).toBeNull();
    expect(matchMarker('RDW-SD')).toBeNull();
    expect(matchMarker('UIBC')).toBe('uibc');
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
        { name: 'Apolipoprotein B', value: 140, unit: 'mg/dL', ref_high: 130 },
        { name: 'Cystatin C', value: 0.8, unit: 'mg/L', ref_low: 0.5, ref_high: 1.0 },
        { name: 'Anti-TPO', value: 9, unit: 'IU/mL' },
        { name: 'Bad range', value: 9, unit: 'x', ref_low: 10, ref_high: 2 },
      ],
    });
    expect(labs.markers[0]).toMatchObject({ refHigh: 130 });
    expect(labs.markers[3].refLow).toBeUndefined();
    const { results, flagged } = analyzeLabs(labs, 'male');
    expect(results.map((r) => r.status)).toEqual(['high', 'normal', 'unknown', 'unknown']);
    expect(results[0]).toMatchObject({ rangeSource: 'lab', range: { low: 0, high: 130 } });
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

describe('specialised panels (vitamins, ratios, hormones)', () => {
  it('assesses the vitamin, mineral, ratio and hormone lines from a full-body panel', async () => {
    const { parseRefText } = await import('../services/labs');
    const rows = [
      ['HDL / LDL RATIO', 0.28, 'Ratio', 'hdl_ldl_ratio'], ['TRIG / HDL RATIO', 5.56, 'Ratio', 'trig_hdl_ratio'], ['TC/ HDL CHOLESTEROL RATIO', 5.5, 'Ratio', 'chol_hdl_ratio'],
      ['LDL / HDL RATIO', 3.5, 'Ratio', 'ldl_hdl_ratio'], ['NON-HDL CHOLESTEROL', 186, 'mg/dL', 'non_hdl'], ['VLDL CHOLESTEROL', 46.18, 'mg/dL', 'vldl'],
      ['VITAMIN B-12', 396, 'pg/mL', 'vitamin_b12'], ['VITAMIN E', 8859.3, 'ng/mL', 'vitamin_e'], ['VITAMIN B6/P5P', 13.98, 'ng/mL', 'vitamin_b6'],
      ['UNSAT.IRON-BINDING CAPACITY(UIBC)', 313.5, 'µg/dL', 'uibc'], ['TESTOSTERONE', 224, 'ng/dL', 'testosterone'], ['SGOT / SGPT RATIO', 0.85, 'Ratio', 'ast_alt_ratio'],
      ['SERUM ALB/GLOBULIN RATIO', 1.27, 'Ratio', 'ag_ratio'], ['LP-PLA2', 181, 'nmol/min/mL', 'lp_pla2'], ['Lipoprotein (a) [Lp(a)]', 6.32, 'mg/dL', 'lpa'],
      ['INSULIN - FASTING', 16.24, 'µIU/mL', 'insulin_fasting'], ['SERUM ZINC', 68.98, 'µg/dL', 'zinc'], ['MAGNESIUM', 1.8, 'mg/dL', 'magnesium'],
    ];
    for (const [n, , u, id] of rows) expect([n, matchMarker(n, u)]).toEqual([n, id]);
    const { results } = analyzeLabs({ markers: rows.map(([name, value, unit]) => ({ name, value, unit })) }, 'male');
    expect(results.filter((r) => r.status === 'unknown')).toEqual([]);
    expect(results.find((r) => r.id === 'vitamin_e')).toMatchObject({ canonical: 8.86, status: 'normal' });
    expect(results.find((r) => r.id === 'testosterone').status).toBe('low');
    expect(parseRefText('Male: 13-17 Female: 12-15')).toBeNull();
    expect(parseRefText('< 200')).toEqual({ low: null, high: 200 });
  });

  it("lets the report's printed range override the app's typical range", () => {
    const { results } = analyzeLabs({ markers: [{ name: 'Vitamin B7/Biotin', value: 1.29, unit: 'ng/mL', refLow: 0.2, refHigh: 1.5 }] });
    expect(results[0]).toMatchObject({ id: 'vitamin_b7', status: 'normal', rangeSource: 'lab' });
  });

  it('reads the range from printed text when Gemini leaves the numbers empty', () => {
    const l = sanitizeLabs({ markers: [{ name: 'UREA / SR.CREATININE RATIO', value: 20.56, unit: 'Ratio', ref_text: '< 52', ref_low: null, ref_high: null }] });
    expect(analyzeLabs(l).results[0]).toMatchObject({ status: 'normal', rangeSource: 'lab' });
  });

  it('requires the range fields so Gemini does not skip them', () => {
    expect(LAB_REPORT_SCHEMA.properties.markers.items.required).toEqual(expect.arrayContaining(['ref_text', 'ref_low', 'ref_high']));
  });
});

describe('kidney ratios', () => {
  it('assesses urea and BUN to creatinine ratios and reads "9:1 - 23:1" ranges', async () => {
    const { parseRefText } = await import('../services/labs');
    expect(matchMarker('BUN / SR.CREATININE RATIO')).toBe('bun_creat_ratio');
    expect(matchMarker('UREA / SR.CREATININE RATIO')).toBe('urea_creat_ratio');
    expect(parseRefText('9:1 - 23:1')).toEqual({ low: 9, high: 23 });
    const { results } = analyzeLabs({ markers: [{ name: 'BUN / SR.CREATININE RATIO', value: 9.61, unit: 'Ratio', refLow: 9, refHigh: 23 }] });
    expect(results[0]).toMatchObject({ status: 'normal', rangeSource: 'lab' });
  });
});
