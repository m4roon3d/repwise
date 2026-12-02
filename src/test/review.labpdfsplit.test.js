/** Long PDFs are read a few pages at a time so results near the end (HbA1c on page 38 of 39) aren't dropped. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';

const { mockGenerateContent } = vi.hoisted(() => ({ mockGenerateContent: vi.fn() }));
vi.mock('@google/genai', () => ({
  Type: { OBJECT: 'OBJECT', ARRAY: 'ARRAY', STRING: 'STRING', INTEGER: 'INTEGER', NUMBER: 'NUMBER', BOOLEAN: 'BOOLEAN' },
  GoogleGenAI: vi.fn().mockImplementation(() => ({ models: { generateContent: mockGenerateContent } })),
}));

import { extractLabReport } from '../services/geminiCoach';
import { splitReportPdf } from '../services/images';
import { analyzeLabs } from '../services/labs';

const ok = (obj) => ({ candidates: [{ finishReason: 'STOP' }], text: JSON.stringify(obj) });
async function pdf(pages) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 200]);
  return { mimeType: 'application/pdf', data: Buffer.from(await doc.save()).toString('base64'), name: 'r.pdf' };
}
beforeEach(() => {
  mockGenerateContent.mockReset();
});

describe('long lab PDFs', () => {
  it('splits a 39-page report into 6-page parts and keeps short ones whole', async () => {
    const parts = await splitReportPdf(await pdf(39));
    expect(parts.map((p) => p.pages)).toEqual([[1, 6], [7, 12], [13, 18], [19, 24], [25, 30], [31, 36], [37, 39]]);
    expect((await splitReportPdf(await pdf(4))).length).toBe(1);
    const notPdf = { mimeType: 'image/jpeg', data: 'x' };
    expect(await splitReportPdf(notPdf)).toEqual([notPdf]);
    expect(await splitReportPdf({ mimeType: 'application/pdf', data: 'bm90IGEgcGRm' })).toHaveLength(1); // unreadable → whole file
  });

  it('reads every part, merges results, and finds HbA1c on the last pages', async () => {
    mockGenerateContent.mockImplementation(async (req) => {
      const text = req.contents[0].parts[0].text;
      if (/pages 37-39/.test(text)) return ok({ is_lab_report: true, report_date: '', markers: [{ name: 'HbA1c', value: 8.5, unit: '%', ref_text: 'Below 5.7%: Normal', ref_low: null, ref_high: 5.7 }, { name: 'Average Blood Glucose (ABG)', value: 197, unit: 'mg/dL', ref_text: '90 - 120 mg/dl', ref_low: 90, ref_high: 120 }] });
      if (/pages 1-6/.test(text)) return ok({ is_lab_report: true, report_date: '2026-08-11', markers: [{ name: 'Hemoglobin', value: 14.2, unit: 'g/dL', ref_text: '13-17', ref_low: 13, ref_high: 17 }] });
      if (/pages 7-12/.test(text)) return ok({ is_lab_report: true, report_date: '', markers: [{ name: 'Hemoglobin', value: 14.2, unit: 'g/dL', ref_text: '13-17', ref_low: 13, ref_high: 17 }] });
      return ok({ is_lab_report: false, report_date: '', markers: [] });
    });
    const labs = await extractLabReport({ file: await pdf(39), apiKey: 'k', model: 'm' });
    expect(mockGenerateContent).toHaveBeenCalledTimes(7);
    expect(labs.date).toBe('2026-08-11');
    expect(labs.markers.map((m) => m.name)).toEqual(['Hemoglobin', 'HbA1c', 'Average Blood Glucose (ABG)']);
    const hba1c = analyzeLabs(labs, 'male').results.find((r) => r.id === 'hba1c');
    expect(hba1c).toMatchObject({ status: 'high', band: 'diabetes range', rangeSource: 'lab' });
  });

  it('says which pages failed instead of silently dropping them', async () => {
    mockGenerateContent.mockImplementation(async (req) => {
      if (/pages 13-18/.test(req.contents[0].parts[0].text)) return { candidates: [{ finishReason: 'STOP' }], text: '' };
      return ok({ is_lab_report: true, markers: [] });
    });
    await expect(extractLabReport({ file: await pdf(20), apiKey: 'k', model: 'm' })).rejects.toThrow(/pages 13-18/);
  });
});
