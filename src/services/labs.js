// Blood-report markers: reference ranges, unit conversion and plain-language meaning.
// This never diagnoses. It flags values outside common adult reference ranges, explains why that matters for
// training, and says when to talk to a doctor. Ranges vary by lab; the report's own range wins when present.

const M = (id, name, unit, aliases, extra) => ({ id, name, unit, aliases, ...extra });


// Cell counts: canonical 10³/µL (= 10⁹/L). Indian labs often print cells/cumm.
const PER_UL = (v) => v / 1000;
const COUNT = {
  'x10^3/ul': (v) => v, '10^3/ul': (v) => v, 'thou/ul': (v) => v, 'k/ul': (v) => v, 'x10^9/l': (v) => v, '10^9/l': (v) => v, 'thou/cumm': (v) => v, '10^3/cumm': (v) => v, 'x10^3/cumm': (v) => v,
  '/cumm': PER_UL, 'cells/cumm': PER_UL, '/ul': PER_UL, 'cells/ul': PER_UL, '/mm3': PER_UL, 'cells/mm3': PER_UL, '/cmm': PER_UL, 'cells/cmm': PER_UL, '/c.mm': PER_UL,
};
/** A calculated line ("LDL/HDL ratio", "VLDL"): matched by pattern so it never borrows a real marker's identity. */
const D = (id, name, unit, pattern, range, extra = {}) => M(id, name, unit, [], { derived: true, pattern, ranges: () => range, ...extra });

/** White-cell differential: a % entry and an absolute-count entry. */
const DIFF = (id, label, names, pct, abs) => [
  M(id, `${label} %`, '%', names, { ranges: () => ({ low: pct[0], high: pct[1] }), pctOnly: true }),
  M(`${id}_abs`, `${label}, absolute`, '10³/µL', names.flatMap((n) => [`absolute ${n}`, `absolute ${n} count`, `${n} absolute`, `${n} absolute count`, `${n} abs`, `abs ${n}`]).concat(id === 'neutrophils' ? ['anc'] : id === 'lymphocytes' ? ['alc'] : id === 'eosinophils' ? ['aec'] : []), {
    convert: COUNT,
    guess: (v) => (v >= 30 ? v / 1000 : v),
    ranges: () => ({ low: abs[0], high: abs[1] }),
  }),
];

// `convert` maps other units to the canonical one. `ranges(sex)` returns { low, high } in canonical units.
export const MARKERS = [
  M('hemoglobin', 'Haemoglobin', 'g/dL', ['hemoglobin', 'haemoglobin', 'hb', 'hgb'], {
    convert: { 'g/l': (v) => v / 10, 'mmol/l': (v) => v * 1.611 },
    ranges: (sex) => (sex === 'male' ? { low: 13.5, high: 17.5 } : { low: 12.0, high: 15.5 }),
    low: { text: 'Low haemoglobin (possible anaemia) reduces how much oxygen reaches your muscles, so training feels harder and recovery is slower.', rpeCap: 7, doctor: true },
  }),
  M('ferritin', 'Ferritin (iron stores)', 'ng/mL', ['ferritin', 's. ferritin', 'serum ferritin'], {
    convert: { 'ug/l': (v) => v, 'µg/l': (v) => v },
    ranges: () => ({ low: 30, high: 300 }),
    low: { text: 'Low iron stores are a common, fixable cause of tiredness and poor endurance.', rpeCap: 7.5, doctor: true },
    high: { text: 'High ferritin can reflect inflammation or other causes; worth discussing with your doctor.', doctor: true },
  }),
  M('hba1c', 'HbA1c', '%', ['hba1c', 'a1c', 'glycated haemoglobin', 'glycated hemoglobin', 'glycosylated haemoglobin', 'glycosylated hemoglobin', 'hemoglobin a1c', 'haemoglobin a1c', 'hb a1c'], {
    convert: { 'mmol/mol': (v) => v / 10.929 + 2.15 },
    ranges: () => ({ low: 4.0, high: 5.6 }),
    bands: [{ min: 6.5, label: 'diabetes range' }, { min: 5.7, label: 'prediabetes range' }],
    high: { text: 'Blood sugar is running high. Strength training is one of the best tools for improving it; check your sugar around workouts if you take diabetes medication.', doctor: true, note: 'glucose' },
  }),
  M('fasting_glucose', 'Fasting glucose', 'mg/dL', ['fasting glucose', 'fasting blood sugar', 'fbs', 'glucose fasting', 'fasting plasma glucose', 'fpg', 'glucose'], {
    convert: { 'mmol/l': (v) => v * 18 },
    ranges: () => ({ low: 70, high: 99 }),
    bands: [{ min: 126, label: 'diabetes range' }, { min: 100, label: 'prediabetes range' }],
    high: { text: 'Fasting sugar is above the normal range. Regular training helps; keep a snack handy if you use glucose-lowering medication.', doctor: true, note: 'glucose' },
    low: { text: 'Low fasting sugar: eat something an hour or two before training.', doctor: false },
  }),
  M('vitamin_d', 'Vitamin D (25-OH)', 'ng/mL', ['vitamin d', '25-oh vitamin d', '25 hydroxy vitamin d', 'vit d', 'vitamin d3', '25(oh)d', 'vitamin d total'], {
    convert: { 'nmol/l': (v) => v / 2.496 },
    ranges: () => ({ low: 30, high: 100 }),
    low: { text: 'Low vitamin D is very common and is linked to muscle weakness and bone health. Ask your doctor about supplementing.', doctor: false },
  }),
  M('vitamin_b12', 'Vitamin B12', 'pg/mL', ['vitamin b12', 'b12', 'cobalamin', 'vit b12'], {
    convert: { 'pmol/l': (v) => v * 1.355 },
    ranges: () => ({ low: 200, high: 900 }),
    low: { text: 'Low B12 can cause fatigue and tingling; worth correcting with your doctor.', doctor: true },
  }),
  M('tsh', 'TSH (thyroid)', 'mIU/L', ['tsh', 'thyroid stimulating hormone', 'ultrasensitive tsh', 'us-tsh'], {
    convert: { 'uiu/ml': (v) => v, 'µiu/ml': (v) => v, 'miu/l': (v) => v },
    ranges: () => ({ low: 0.4, high: 4.5 }),
    high: { text: 'A high TSH can mean an under-active thyroid, which often shows up as low energy and slow recovery.', doctor: true, rpeCap: 7.5 },
    low: { text: 'A low TSH can mean an over-active thyroid, which raises heart rate; keep intensity moderate until checked.', doctor: true, rpeCap: 7 },
  }),
  M('total_cholesterol', 'Total cholesterol', 'mg/dL', ['total cholesterol', 'cholesterol total', 'cholesterol', 's. cholesterol'], {
    convert: { 'mmol/l': (v) => v * 38.67 },
    ranges: () => ({ low: 0, high: 199 }),
    high: { text: 'Cholesterol is above the desirable range. Regular training plus some cardio helps.', doctor: false, note: 'cardio' },
  }),
  M('ldl', 'LDL cholesterol', 'mg/dL', ['ldl', 'ldl cholesterol', 'ldl-c', 'ldl direct'], {
    convert: { 'mmol/l': (v) => v * 38.67 },
    ranges: () => ({ low: 0, high: 129 }),
    high: { text: 'LDL ("bad" cholesterol) is high. Exercise helps, and your doctor may suggest more.', doctor: true, note: 'cardio' },
  }),
  M('hdl', 'HDL cholesterol', 'mg/dL', ['hdl', 'hdl cholesterol', 'hdl-c'], {
    convert: { 'mmol/l': (v) => v * 38.67 },
    ranges: (sex) => ({ low: sex === 'male' ? 40 : 50, high: 1000 }),
    low: { text: 'HDL ("good" cholesterol) is low. Regular aerobic work is one of the few things that raises it.', doctor: false, note: 'cardio' },
  }),
  M('triglycerides', 'Triglycerides', 'mg/dL', ['triglycerides', 'triglyceride', 'tg', 'trigs'], {
    convert: { 'mmol/l': (v) => v * 88.57 },
    ranges: () => ({ low: 0, high: 149 }),
    high: { text: 'Triglycerides are high. Training, fewer refined carbs and less alcohol usually bring them down.', doctor: false, note: 'cardio' },
  }),
  M('crp', 'CRP (inflammation)', 'mg/L', ['crp', 'c-reactive protein', 'hs-crp', 'hscrp', 'c reactive protein'], {
    convert: { 'mg/dl': (v) => v * 10 },
    ranges: () => ({ low: 0, high: 3 }),
    high: { text: 'Raised inflammation marker. If you are or were recently unwell, ease off until it settles.', doctor: true, rpeCap: 7 },
  }),
  M('creatinine', 'Creatinine (kidney)', 'mg/dL', ['creatinine', 's. creatinine', 'serum creatinine'], {
    convert: { 'umol/l': (v) => v / 88.4, 'µmol/l': (v) => v / 88.4 },
    ranges: (sex) => (sex === 'male' ? { low: 0.7, high: 1.3 } : { low: 0.5, high: 1.1 }),
    high: { text: 'Creatinine is above range. It can be raised by muscle mass or hard training, but it is a kidney marker, so check with your doctor.', doctor: true },
  }),
  // ---- Blood count (CBC) ----
  M('rbc', 'Red blood cells (RBC)', 'million/µL', ['rbc', 'rbc count', 'red blood cell count', 'red blood cells', 'total rbc', 'total rbc count', 'erythrocyte count', 'erythrocytes'], {
    convert: { 'x10^12/l': (v) => v, '10^12/l': (v) => v, 'mill/cumm': (v) => v, 'million/cumm': (v) => v, 'millions/cumm': (v) => v, 'mill/ul': (v) => v, 'million/ul': (v) => v, 'x10^6/ul': (v) => v, '10^6/ul': (v) => v },
    ranges: (sex) => (sex === 'male' ? { low: 4.5, high: 5.9 } : { low: 4.0, high: 5.2 }),
    low: { text: 'A low red cell count often goes with low haemoglobin; it can make training feel harder.', doctor: true },
  }),
  M('hematocrit', 'Haematocrit (PCV)', '%', ['hematocrit', 'haematocrit', 'hct', 'pcv', 'packed cell volume'], {
    convert: { 'l/l': (v) => v * 100 },
    ranges: (sex) => (sex === 'male' ? { low: 40, high: 52 } : { low: 36, high: 48 }),
    high: { text: 'A high haematocrit is often just dehydration; drink well before and after training and recheck.', doctor: false },
  }),
  M('mcv', 'MCV (red cell size)', 'fL', ['mcv', 'mean corpuscular volume', 'mean cell volume'], {
    ranges: () => ({ low: 80, high: 100 }),
    low: { text: 'Small red cells can point to low iron.', doctor: false },
    high: { text: 'Large red cells can point to low B12 or folate.', doctor: false },
  }),
  M('mch', 'MCH', 'pg', ['mch', 'mean corpuscular hemoglobin', 'mean corpuscular haemoglobin', 'mean cell hemoglobin', 'mean cell haemoglobin'], {
    ranges: () => ({ low: 27, high: 33 }),
  }),
  M('mchc', 'MCHC', 'g/dL', ['mchc', 'mean corpuscular hemoglobin concentration', 'mean corpuscular haemoglobin concentration', 'mean cell hemoglobin concentration', 'mean cell haemoglobin concentration'], {
    convert: { 'g/l': (v) => v / 10, '%': (v) => v },
    ranges: () => ({ low: 32, high: 36 }),
  }),
  M('rdw', 'RDW (red cell spread)', '%', ['rdw', 'rdw-cv', 'rdw cv', 'red cell distribution width', 'red cell distribution width cv'], {
    ranges: () => ({ low: 11.5, high: 14.5 }),
    exclude: /\bsd\b/,
  }),
  M('wbc', 'White blood cells (WBC)', '10³/µL', ['wbc', 'wbc count', 'total wbc count', 'total wbc', 'white blood cell count', 'white blood cells', 'tlc', 'total leucocyte count', 'total leukocyte count', 'total leucocytes count', 'leucocyte count', 'leukocyte count', 'leucocytes', 'leukocytes'], {
    convert: COUNT,
    guess: (v) => (v >= 200 ? v / 1000 : v),
    ranges: () => ({ low: 4.0, high: 11.0 }),
    high: { text: 'A raised white cell count can mean your body is fighting an infection; train lightly until you feel well.', doctor: true, rpeCap: 7.5 },
    low: { text: 'A low white cell count is worth checking with your doctor.', doctor: true },
  }),
  ...DIFF('neutrophils', 'Neutrophils', ['neutrophils', 'neutrophil', 'polymorphs', 'segmented neutrophils'], [40, 80], [2.0, 7.0]),
  ...DIFF('lymphocytes', 'Lymphocytes', ['lymphocytes', 'lymphocyte'], [20, 40], [1.0, 3.0]),
  ...DIFF('monocytes', 'Monocytes', ['monocytes', 'monocyte'], [2, 10], [0.2, 1.0]),
  ...DIFF('eosinophils', 'Eosinophils', ['eosinophils', 'eosinophil'], [1, 6], [0.02, 0.5]),
  ...DIFF('basophils', 'Basophils', ['basophils', 'basophil'], [0, 2], [0, 0.1]),
  M('platelets', 'Platelets', '10³/µL', ['platelets', 'platelet count', 'plt', 'platelet', 'thrombocytes', 'total platelet count'], {
    convert: { ...COUNT, 'lakhs/cumm': (v) => v * 100, 'lakh/cumm': (v) => v * 100, 'lakhs/ul': (v) => v * 100, 'lakh/ul': (v) => v * 100, 'lakhs/mm3': (v) => v * 100 },
    ranges: () => ({ low: 150, high: 410 }),
    exclude: /distribution|pdw|large|crit/,
    guess: (v) => (v >= 1000 ? v / 1000 : v < 15 ? v * 100 : v),
    low: { text: 'Low platelets mean you may bruise or bleed more easily; check with your doctor before heavy or contact training.', doctor: true },
  }),
  M('mpv', 'MPV (platelet size)', 'fL', ['mpv', 'mean platelet volume'], { ranges: () => ({ low: 7.5, high: 11.5 }) }),
  M('esr', 'ESR (inflammation)', 'mm/hr', ['esr', 'erythrocyte sedimentation rate', 'sed rate'], {
    convert: { 'mm/1sthr': (v) => v, 'mm/1st hr': (v) => v, 'mm/h': (v) => v },
    ranges: (sex) => ({ low: 0, high: sex === 'male' ? 15 : 20 }),
    high: { text: 'A raised ESR is a general sign of inflammation; ease off if you have been unwell.', doctor: true },
  }),
  // ---- Liver ----
  M('bilirubin_total', 'Bilirubin, total', 'mg/dL', ['bilirubin', 'total bilirubin', 'bilirubin total', 's. bilirubin', 'serum bilirubin', 'bilirubin total serum'], {
    convert: { 'umol/l': (v) => v / 17.1 },
    ranges: () => ({ low: 0.2, high: 1.2 }),
    high: { text: 'Bilirubin is a little high. This is often harmless (Gilbert syndrome), but worth showing your doctor.', doctor: true },
  }),
  M('bilirubin_direct', 'Bilirubin, direct', 'mg/dL', ['direct bilirubin', 'bilirubin direct', 'conjugated bilirubin', 'bilirubin conjugated'], {
    convert: { 'umol/l': (v) => v / 17.1 },
    ranges: () => ({ low: 0, high: 0.3 }),
    high: { text: 'Direct bilirubin is above range; your doctor will want to see this alongside your liver enzymes.', doctor: true },
  }),
  M('bilirubin_indirect', 'Bilirubin, indirect', 'mg/dL', ['indirect bilirubin', 'bilirubin indirect', 'unconjugated bilirubin', 'bilirubin unconjugated'], {
    convert: { 'umol/l': (v) => v / 17.1 },
    ranges: () => ({ low: 0.1, high: 1.0 }),
  }),
  M('ast', 'AST / SGOT (liver)', 'U/L', ['ast', 'sgot', 'ast sgot', 'sgot ast', 'aspartate aminotransferase', 'aspartate transaminase'], {
    convert: { 'iu/l': (v) => v },
    ranges: () => ({ low: 0, high: 40 }),
    high: { text: 'AST rises for a day or two after hard lifting because it is also in muscle. Avoid heavy training for 2 to 3 days before your next test.', doctor: false },
  }),
  M('alt', 'ALT / SGPT (liver)', 'U/L', ['alt', 'sgpt', 'alt sgpt', 'sgpt alt', 'alanine aminotransferase', 'alanine transaminase'], {
    convert: { 'iu/l': (v) => v },
    ranges: (sex) => ({ low: 0, high: sex === 'male' ? 45 : 35 }),
    high: { text: 'ALT is raised. Fatty liver is the most common cause, and it improves with weight loss, regular exercise and less alcohol and sugar.', doctor: true, note: 'cardio' },
  }),
  M('alp', 'Alkaline phosphatase (ALP)', 'U/L', ['alp', 'alkaline phosphatase', 'alk phos', 'alk. phosphatase', 's. alkaline phosphatase'], {
    convert: { 'iu/l': (v) => v },
    ranges: () => ({ low: 40, high: 130 }),
  }),
  M('ggt', 'GGT (liver)', 'U/L', ['ggt', 'gamma gt', 'ggtp', 'gamma glutamyl transferase', 'gamma glutamyl transpeptidase', 'gamma-glutamyl transferase'], {
    convert: { 'iu/l': (v) => v },
    ranges: (sex) => ({ low: 0, high: sex === 'male' ? 60 : 40 }),
    high: { text: 'GGT is raised; alcohol and fatty liver are the usual causes.', doctor: true },
  }),
  M('total_protein', 'Total protein', 'g/dL', ['total protein', 'protein total', 's. protein', 'serum protein', 'total proteins', 'serum total protein'], {
    convert: { 'g/l': (v) => v / 10 },
    ranges: () => ({ low: 6.0, high: 8.3 }),
  }),
  M('albumin', 'Albumin', 'g/dL', ['albumin', 's. albumin', 'serum albumin'], {
    convert: { 'g/l': (v) => v / 10 },
    ranges: () => ({ low: 3.5, high: 5.2 }),
    exclude: /micro|creatinine/,
    low: { text: 'Low albumin can reflect low protein intake or illness; worth discussing with your doctor.', doctor: true },
  }),
  M('globulin', 'Globulin', 'g/dL', ['globulin', 's. globulin', 'serum globulin'], {
    convert: { 'g/l': (v) => v / 10 },
    ranges: () => ({ low: 2.0, high: 3.5 }),
    exclude: /binding|immuno/,
  }),
  // ---- Kidney & electrolytes ----
  M('urea', 'Urea', 'mg/dL', ['urea', 'blood urea', 's. urea', 'serum urea'], {
    convert: { 'mmol/l': (v) => v * 6.006 },
    ranges: () => ({ low: 15, high: 45 }),
    high: { text: 'Urea is a little high. A high-protein diet or not drinking enough can raise it.', doctor: false },
  }),
  M('bun', 'Blood urea nitrogen (BUN)', 'mg/dL', ['bun', 'blood urea nitrogen', 'urea nitrogen', 'bun serum'], {
    convert: { 'mmol/l': (v) => v * 2.801 },
    ranges: () => ({ low: 7, high: 20 }),
    high: { text: 'BUN is a little high. A high-protein diet or not drinking enough can raise it.', doctor: false },
  }),
  M('uric_acid', 'Uric acid', 'mg/dL', ['uric acid', 's. uric acid', 'serum uric acid', 'urate'], {
    convert: { 'umol/l': (v) => v / 59.48, 'mmol/l': (v) => v * 16.81 },
    ranges: (sex) => (sex === 'male' ? { low: 3.4, high: 7.0 } : { low: 2.4, high: 6.0 }),
    high: { text: 'Uric acid is high, which raises the risk of gout. Drink plenty of water and go easy on alcohol, sugary drinks and organ meats.', doctor: true },
  }),
  M('egfr', 'eGFR (kidney function)', 'mL/min/1.73m²', ['egfr', 'estimated gfr', 'estimated glomerular filtration rate', 'gfr'], {
    convert: { 'ml/min/1.73m2': (v) => v, 'ml/min/1.73m^2': (v) => v, 'ml/min': (v) => v },
    ranges: () => ({ low: 60, high: 1000 }),
    low: { text: 'eGFR is below 60, which suggests reduced kidney function. Check with your doctor about protein and supplement intake.', doctor: true },
  }),
  M('calcium', 'Calcium', 'mg/dL', ['calcium', 's. calcium', 'serum calcium', 'total calcium', 'calcium total'], {
    convert: { 'mmol/l': (v) => v * 4.008 },
    ranges: () => ({ low: 8.5, high: 10.5 }),
    exclude: /ionized|ionised|urine/,
  }),
  M('phosphorus', 'Phosphorus', 'mg/dL', ['phosphorus', 'phosphate', 'inorganic phosphorus', 's. phosphorus'], {
    convert: { 'mmol/l': (v) => v * 3.097 },
    ranges: () => ({ low: 2.5, high: 4.5 }),
  }),
  M('sodium', 'Sodium', 'mmol/L', ['sodium', 'na+', 's. sodium', 'serum sodium'], {
    convert: { 'meq/l': (v) => v },
    ranges: () => ({ low: 135, high: 145 }),
    low: { text: 'Sodium is low; avoid drinking very large amounts of plain water during long sessions.', doctor: true },
  }),
  M('potassium', 'Potassium', 'mmol/L', ['potassium', 'k+', 's. potassium', 'serum potassium'], {
    convert: { 'meq/l': (v) => v },
    ranges: () => ({ low: 3.5, high: 5.1 }),
    low: { text: 'Low potassium can cause cramps and weakness.', doctor: true },
    high: { text: 'High potassium needs a doctor to look at it.', doctor: true },
  }),
  M('chloride', 'Chloride', 'mmol/L', ['chloride', 's. chloride', 'serum chloride'], {
    convert: { 'meq/l': (v) => v },
    ranges: () => ({ low: 98, high: 107 }),
  }),
  // ---- Thyroid ----
  M('t3', 'T3, total', 'ng/dL', ['t3', 'total t3', 't3 total', 'triiodothyronine', 'total triiodothyronine', 'triiodothyronine total'], {
    convert: { 'nmol/l': (v) => v * 65.1 },
    ranges: () => ({ low: 80, high: 200 }),
    exclude: /reverse|uptake/,
  }),
  M('t4', 'T4, total', 'µg/dL', ['t4', 'total t4', 't4 total', 'thyroxine', 'total thyroxine', 'thyroxine total'], {
    convert: { 'nmol/l': (v) => v / 12.87, 'ug/dl': (v) => v },
    ranges: () => ({ low: 5.0, high: 12.0 }),
    exclude: /binding/,
  }),
  M('ft3', 'Free T3', 'pg/mL', ['free t3', 'ft3', 'free triiodothyronine'], {
    convert: { 'pmol/l': (v) => v * 0.651 },
    ranges: () => ({ low: 2.0, high: 4.4 }),
  }),
  M('ft4', 'Free T4', 'ng/dL', ['free t4', 'ft4', 'free thyroxine'], {
    convert: { 'pmol/l': (v) => v / 12.87 },
    ranges: () => ({ low: 0.9, high: 1.7 }),
  }),
  // ---- Iron studies, vitamins and more ----
  M('iron', 'Serum iron', 'µg/dL', ['iron', 'serum iron', 's. iron', 'iron serum'], {
    convert: { 'umol/l': (v) => v * 5.585, 'ug/dl': (v) => v },
    ranges: () => ({ low: 60, high: 170 }),
    low: { text: 'Low serum iron, together with ferritin, can explain tiredness and poor endurance.', doctor: true },
  }),
  M('tibc', 'TIBC (iron binding)', 'µg/dL', ['tibc', 'total iron binding capacity', 'iron binding capacity'], {
    convert: { 'umol/l': (v) => v * 5.585, 'ug/dl': (v) => v },
    ranges: () => ({ low: 250, high: 450 }),
    exclude: /unsaturated|uibc/,
  }),
  M('tsat', 'Transferrin saturation', '%', ['transferrin saturation', 'tsat', '% saturation', 'iron saturation', 'percent saturation', '% transferrin saturation'], {
    ranges: () => ({ low: 20, high: 50 }),
  }),
  M('folate', 'Folate (folic acid)', 'ng/mL', ['folate', 'folic acid', 'serum folate', 'vitamin b9'], {
    convert: { 'nmol/l': (v) => v / 2.266 },
    ranges: () => ({ low: 4, high: 20 }),
    low: { text: 'Low folate can cause tiredness; leafy greens, dal and fortified foods help.', doctor: false },
  }),
  M('homocysteine', 'Homocysteine', 'µmol/L', ['homocysteine', 'serum homocysteine'], {
    convert: { 'umol/l': (v) => v },
    ranges: () => ({ low: 0, high: 15 }),
    high: { text: 'High homocysteine is linked to heart risk and often to low B12 or folate.', doctor: true, note: 'cardio' },
  }),
  M('pp_glucose', 'Glucose after meals (PP)', 'mg/dL', ['pp glucose', 'ppbs', 'post prandial glucose', 'postprandial glucose', 'post prandial blood sugar', 'glucose pp', 'glucose post prandial', 'blood sugar pp', 'plasma glucose pp'], {
    convert: { 'mmol/l': (v) => v * 18 },
    ranges: () => ({ low: 70, high: 139 }),
    bands: [{ min: 200, label: 'diabetes range' }, { min: 140, label: 'prediabetes range' }],
    high: { text: 'Sugar after meals is running high. A 10 to 15 minute walk after eating helps a lot.', doctor: true, note: 'glucose' },
  }),
  M('eag', 'Estimated average glucose', 'mg/dL', ['estimated average glucose', 'eag', 'average blood glucose', 'mean blood glucose', 'mean plasma glucose'], {
    convert: { 'mmol/l': (v) => v * 18 },
    ranges: () => ({ low: 68, high: 114 }),
    note: 'glucose',
  }),
  // ---- More vitamins (ranges vary by method; the lab's printed range wins) ----
  M('vitamin_a', 'Vitamin A (retinol)', 'ng/mL', ['vitamin a', 'retinol', 'vit a'], {
    convert: { 'ug/l': (v) => v, 'mg/l': (v) => v * 1000, 'ug/dl': (v) => v * 10, 'umol/l': (v) => v * 286.5 },
    ranges: () => ({ low: 300, high: 800 }),
  }),
  M('vitamin_e', 'Vitamin E', 'mg/L', ['vitamin e', 'tocopherol', 'alpha tocopherol', 'vit e'], {
    convert: { 'ug/ml': (v) => v, 'ng/ml': (v) => v / 1000, 'mg/dl': (v) => v * 10, 'umol/l': (v) => v / 2.322 },
    ranges: () => ({ low: 5.5, high: 17 }),
  }),
  M('vitamin_k', 'Vitamin K', 'ng/mL', ['vitamin k', 'vitamin k1', 'phylloquinone', 'vit k'], {
    convert: { 'ug/l': (v) => v, 'nmol/l': (v) => v / 2.22 },
    ranges: () => ({ low: 0.1, high: 2.2 }),
  }),
  M('vitamin_b1', 'Vitamin B1 (thiamine)', 'ng/mL', ['vitamin b1', 'thiamine', 'thiamin', 'vit b1'], {
    convert: { 'ug/l': (v) => v },
    ranges: () => ({ low: 0.5, high: 4.0 }),
  }),
  M('vitamin_b2', 'Vitamin B2 (riboflavin)', 'ng/mL', ['vitamin b2', 'riboflavin', 'vit b2'], {
    convert: { 'ug/l': (v) => v },
    ranges: () => ({ low: 1.6, high: 68.2 }),
  }),
  M('vitamin_b3', 'Vitamin B3 (niacin)', 'ng/mL', ['vitamin b3', 'niacin', 'nicotinic acid', 'vit b3'], {
    convert: { 'ug/l': (v) => v },
    ranges: () => ({ low: 0.5, high: 8.45 }),
  }),
  M('vitamin_b5', 'Vitamin B5 (pantothenic acid)', 'ng/mL', ['vitamin b5', 'pantothenic acid', 'pantothenic', 'vit b5'], {
    convert: { 'ug/l': (v) => v },
    ranges: () => ({ low: 11, high: 150 }),
  }),
  M('vitamin_b6', 'Vitamin B6 (P5P)', 'ng/mL', ['vitamin b6', 'p5p', 'pyridoxal 5 phosphate', 'pyridoxal phosphate', 'plp', 'pyridoxine', 'vit b6'], {
    convert: { 'ug/l': (v) => v, 'nmol/l': (v) => v / 4.05 },
    ranges: () => ({ low: 5, high: 50 }),
    low: { text: 'Low B6 can cause tiredness; chickpeas, bananas, potatoes, poultry and fish are good sources.', doctor: false },
  }),
  M('vitamin_b7', 'Vitamin B7 (biotin)', 'ng/mL', ['vitamin b7', 'biotin', 'vit b7'], {
    convert: { 'ug/l': (v) => v },
    ranges: () => ({ low: 0.2, high: 1.2 }),
    high: { text: 'High biotin is almost always from supplements (hair/skin/nail products) and is harmless, but it can distort thyroid and heart tests. Stop it 2 to 3 days before blood tests.', doctor: false },
  }),
  // ---- Minerals ----
  M('zinc', 'Zinc', 'µg/dL', ['zinc', 'serum zinc', 's. zinc'], {
    convert: { 'umol/l': (v) => v * 6.54, 'ug/dl': (v) => v },
    ranges: () => ({ low: 60, high: 120 }),
    low: { text: 'Low zinc can slow recovery and affect immunity; meat, eggs, seeds, nuts and dal help.', doctor: false },
  }),
  M('copper', 'Copper', 'µg/dL', ['copper', 'serum copper', 's. copper'], {
    convert: { 'umol/l': (v) => v * 6.355, 'ug/dl': (v) => v },
    ranges: () => ({ low: 70, high: 140 }),
  }),
  M('magnesium', 'Magnesium', 'mg/dL', ['magnesium', 'serum magnesium', 's. magnesium'], {
    convert: { 'mmol/l': (v) => v * 2.43, 'meq/l': (v) => v * 1.215 },
    ranges: () => ({ low: 1.7, high: 2.4 }),
    low: { text: 'Low magnesium can cause cramps and poor sleep; nuts, seeds, greens and whole grains help.', doctor: false },
  }),
  M('uibc', 'UIBC (unsaturated iron binding)', 'µg/dL', ['uibc', 'unsaturated iron binding capacity', 'unsat iron binding capacity'], {
    convert: { 'umol/l': (v) => v * 5.585, 'ug/dl': (v) => v },
    ranges: () => ({ low: 150, high: 375 }),
  }),
  // ---- Heart risk extras ----
  M('lpa', 'Lipoprotein (a)', 'mg/dL', ['lipoprotein a', 'lp a', 'lpa', 'lipoprotein little a'], {
    ranges: () => ({ low: 0, high: 30 }),
    high: { text: 'Lp(a) is mostly genetic and raises heart risk; exercise does not lower it much, so your doctor may focus on lowering LDL instead.', doctor: true, note: 'cardio' },
  }),
  M('lp_pla2', 'Lp-PLA2 (artery inflammation)', 'nmol/min/mL', ['lp pla2', 'lppla2', 'lipoprotein associated phospholipase a2', 'plac'], {
    ranges: () => ({ low: 0, high: 225 }),
    high: { text: 'Lp-PLA2 is a marker of inflammation in the arteries; regular cardio and lower LDL help.', doctor: true, note: 'cardio' },
  }),
  M('lipase', 'Lipase (pancreas)', 'U/L', ['lipase', 'serum lipase', 's. lipase'], {
    convert: { 'iu/l': (v) => v },
    ranges: () => ({ low: 0, high: 60 }),
    high: { text: 'Lipase is above range; this is a pancreas marker worth showing your doctor.', doctor: true },
  }),
  // ---- Hormones ----
  M('insulin_fasting', 'Insulin, fasting', 'µIU/mL', ['insulin', 'fasting insulin', 'insulin fasting', 'serum insulin'], {
    convert: { 'uiu/ml': (v) => v, 'miu/l': (v) => v, 'uu/ml': (v) => v, 'pmol/l': (v) => v / 6 },
    ranges: () => ({ low: 2, high: 25 }),
    exclude: /\b(pp|post|random)\b/,
    high: { text: 'High fasting insulin is an early sign of insulin resistance. Strength training and post-meal walks improve it.', doctor: true, note: 'glucose' },
  }),
  M('testosterone', 'Testosterone, total', 'ng/dL', ['testosterone', 'total testosterone', 'testosterone total', 'serum testosterone'], {
    convert: { 'nmol/l': (v) => v * 28.84, 'ng/ml': (v) => v * 100 },
    ranges: (sex) => (sex === 'female' ? { low: 15, high: 70 } : { low: 264, high: 916 }),
    exclude: /free|bioavailable/,
    low: { text: 'Testosterone is below range. Poor sleep, high body fat, stress and illness all lower it. Ask your doctor to repeat it on an early-morning sample before acting on it.', doctor: true },
  }),
  // ---- Calculated ratios and lipid fractions (matched by pattern, not alias) ----
  D('non_hdl', 'Non-HDL cholesterol', 'mg/dL', /\bnon\s*hdl\b/, { low: 0, high: 159 }, { convert: { 'mmol/l': (v) => v * 38.67 }, high: { text: 'Non-HDL (all the "bad" cholesterol together) is high. Cardio, fibre and fewer fried foods help.', doctor: false, note: 'cardio' } }),
  D('vldl', 'VLDL cholesterol', 'mg/dL', /\bvldl\b/, { low: 5, high: 40 }, { convert: { 'mmol/l': (v) => v * 38.67 }, high: { text: 'VLDL tracks triglycerides; cutting sugar, refined carbs and alcohol brings it down.', doctor: false, note: 'cardio' } }),
  D('ldl_hdl_ratio', 'LDL / HDL ratio', 'ratio', /\bldl( cholesterol| c)?\s+hdl\b/, { low: 0, high: 3.5 }, { high: { text: 'More LDL relative to HDL than ideal. Cardio raises HDL; diet and cardio lower LDL.', doctor: false, note: 'cardio' } }),
  D('hdl_ldl_ratio', 'HDL / LDL ratio', 'ratio', /\bhdl( cholesterol| c)?\s+ldl\b/, { low: 0.3, high: 1000 }),
  D('trig_hdl_ratio', 'Triglyceride / HDL ratio', 'ratio', /\b(trig\w*|tg)( cholesterol)?\s+hdl\b/, { low: 0, high: 3 }, { high: { text: 'A high triglyceride-to-HDL ratio often goes with insulin resistance. Cutting sugar and refined carbs and adding cardio both help.', doctor: false, note: 'cardio' } }),
  D('chol_hdl_ratio', 'Total cholesterol / HDL ratio', 'ratio', /\b(tc|total cholesterol|cholesterol|chol)\s+hdl\b/, { low: 0, high: 5 }, { high: { text: 'Total cholesterol is high compared with HDL. Cardio and a fibre-rich diet improve this.', doctor: false, note: 'cardio' } }),
  D('bun_creat_ratio', 'BUN / creatinine ratio', 'ratio', /\b(bun|blood urea nitrogen|urea nitrogen)\b.*\bcreat/, { low: 10, high: 20 }, {
    low: { text: 'A slightly low ratio is common and usually harmless (lighter protein intake or good hydration). It only matters alongside your other kidney results.', doctor: false },
    high: { text: 'A high ratio is often just dehydration or a very high-protein diet; drink well and recheck.', doctor: false },
  }),
  D('urea_creat_ratio', 'Urea / creatinine ratio', 'ratio', /\burea\b.*\bcreat/, { low: 21, high: 43 }, {
    low: { text: 'A slightly low ratio is common and usually harmless (lighter protein intake or good hydration). It only matters alongside your other kidney results.', doctor: false },
    high: { text: 'A high ratio is often just dehydration or a very high-protein diet; drink well and recheck.', doctor: false },
  }),
  D('ag_ratio', 'Albumin / globulin ratio', 'ratio', /\b(alb\w*|a)\s+(glob\w*|g)\b/, { low: 0.9, high: 2.0 }),
  D('ast_alt_ratio', 'SGOT / SGPT ratio', 'ratio', /\b(sgot|ast)\s+(sgpt|alt)\b/, { low: 0, high: 2 }),
];

export const MARKER_MAP = Object.fromEntries(MARKERS.map((m) => [m.id, m]));

/** Body systems, in the order the Health tab shows them. */
export const MARKER_GROUPS = [
  { id: 'lipids', label: 'Cholesterol & blood fats', short: 'cholesterol', ids: ['total_cholesterol', 'ldl', 'hdl', 'triglycerides', 'non_hdl', 'vldl', 'chol_hdl_ratio', 'ldl_hdl_ratio', 'hdl_ldl_ratio', 'trig_hdl_ratio', 'lpa', 'lp_pla2', 'homocysteine'] },
  { id: 'sugar', label: 'Blood sugar', short: 'blood sugar', ids: ['fasting_glucose', 'pp_glucose', 'hba1c', 'eag', 'insulin_fasting'] },
  { id: 'vitamins', label: 'Vitamins', short: 'vitamins', ids: ['vitamin_d', 'vitamin_b12', 'folate', 'vitamin_a', 'vitamin_e', 'vitamin_k', 'vitamin_b1', 'vitamin_b2', 'vitamin_b3', 'vitamin_b5', 'vitamin_b6', 'vitamin_b7'] },
  { id: 'blood', label: 'Iron & blood', short: 'iron', ids: ['hemoglobin', 'ferritin', 'iron', 'tibc', 'uibc', 'tsat'] },
  { id: 'cbc', label: 'Blood count', short: 'blood count', ids: ['rbc', 'hematocrit', 'mcv', 'mch', 'mchc', 'rdw', 'wbc', 'neutrophils', 'lymphocytes', 'monocytes', 'eosinophils', 'basophils', 'neutrophils_abs', 'lymphocytes_abs', 'monocytes_abs', 'eosinophils_abs', 'basophils_abs', 'platelets', 'mpv'] },
  { id: 'thyroid', label: 'Thyroid & hormones', short: 'thyroid', ids: ['tsh', 't3', 't4', 'ft3', 'ft4', 'testosterone'] },
  { id: 'inflammation', label: 'Inflammation', short: 'inflammation', ids: ['crp', 'esr'], groupWord: true },
  { id: 'liver', label: 'Liver & pancreas', short: 'liver', ids: ['bilirubin_total', 'bilirubin_direct', 'bilirubin_indirect', 'ast', 'alt', 'ast_alt_ratio', 'alp', 'ggt', 'total_protein', 'albumin', 'globulin', 'ag_ratio', 'lipase'] },
  { id: 'kidney', label: 'Kidney & minerals', short: 'kidney', ids: ['creatinine', 'urea', 'bun', 'urea_creat_ratio', 'bun_creat_ratio', 'uric_acid', 'egfr', 'calcium', 'phosphorus', 'magnesium', 'zinc', 'copper', 'sodium', 'potassium', 'chloride'] },
];
const GROUP_OF = Object.fromEntries(MARKER_GROUPS.flatMap((g) => g.ids.map((id) => [id, g.id])));
export const groupOf = (id) => GROUP_OF[id] || 'other';

/** Results sorted into body-system groups: [{ id, label, short, items }], empty groups dropped. */
export function groupResults(results) {
  const groups = [...MARKER_GROUPS, { id: 'other', label: 'Other', short: 'other results', ids: [] }].map((g) => ({ ...g, items: [] }));
  for (const r of results) groups.find((g) => g.id === groupOf(r.id)).items.push(r);
  return groups.filter((g) => g.items.length);
}

/** Marker name without the bracketed hint: "Vitamin D (25-OH)" → "Vitamin D". */
export const shortName = (r) => String(r?.name || '').replace(/\s*\(.*?\)\s*/g, ' ').trim();

/** One plain line, e.g. "Mostly cholesterol & blood fats, plus low vitamins and raised inflammation." */
export function flaggedHeadline(flagged) {
  const groups = groupResults(flagged).sort((a, b) => b.items.length - a.items.length);
  if (!groups.length) return '';
  const word = (g) => {
    const dirs = new Set(g.items.map((r) => r.status));
    const lead = dirs.size === 1 ? (dirs.has('high') ? 'raised ' : 'low ') : '';
    if (g.items.length === 1 && g.ids.length > 1 && !g.groupWord) {
      const n = shortName(g.items[0]);
      return `${lead}${/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n}`;
    }
    return `${lead}${g.short}`;
  };
  const [first, ...rest] = groups;
  if (!rest.length) return `${first.items.length > 1 ? 'All in' : 'Just'} ${first.label.toLowerCase()}.`.replace('Just ', 'One result: ');
  const tail = rest.map(word);
  const list = tail.length > 1 ? `${tail.slice(0, -1).join(', ')} and ${tail.at(-1)}` : tail[0];
  return `${first.items.length > 1 ? 'Mostly' : 'Mainly'} ${first.label.toLowerCase()}, plus ${list}.`;
}

/** Ratios and derived lipids ("Chol/HDL ratio", "Non-HDL", "VLDL") are not the marker they mention. */
export function isDerivedName(name) {
  const n = String(name || '').toLowerCase();
  return /\bratio\b/.test(n) || /non[\s-]*hdl/.test(n) || /\bvldl\b/.test(n) || /(chol|hdl|ldl|tg|trig)[a-z.]*\s*\/\s*(chol|hdl|ldl|tg|trig)/.test(n);
}

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/([a-z])-(\d)/g, '$1$2')
    .replace(/[()[\],:/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Matches a printed test name to a known marker. Longest alias wins, so "LDL cholesterol" beats "cholesterol". */
export function matchMarker(name, unit) {
  const n = norm(name);
  // Urine tests share names with blood tests ("urine creatinine") but not their ranges.
  if (!n || /\b(urine|urinary)\b/.test(n)) return null;
  if (isDerivedName(name)) return MARKERS.find((m) => m.derived && m.pattern.test(n))?.id || null;
  let best = null;
  for (const m of MARKERS) {
    for (const a of m.aliases) {
      const alias = norm(a);
      const hit = n === alias || new RegExp(`(^|\\s)${alias.replace(/[.*+?^${}|\\]/g, '\\$&')}(\\s|$)`).test(n);
      if (hit && (!best || alias.length > best.len)) best = { id: m.id, len: alias.length };
    }
  }
  // "glucose" alone in a PP / random context is not fasting glucose.
  if (best?.id === 'fasting_glucose' && /\b(pp|post ?prandial|random|rbs|ppbs)\b/.test(n)) return null;
  if (best && MARKER_MAP[best.id].exclude?.test(n)) return null;
  // "Neutrophils 3600 /cumm" is the absolute count, not the percentage.
  if (best && MARKER_MAP[best.id].pctOnly && isCountUnit(unit)) return `${best.id}_abs`;
  return best?.id || null;
}

/** "x 10³ / µL" → "x10^3/ul", "Cells/cu.mm" → "cells/cumm", so unit spellings compare equal. */
export function normUnit(unit) {
  return String(unit || '')
    .toLowerCase()
    .replace(/[µμ]/g, 'u')
    .replace(/³/g, '^3').replace(/⁶/g, '^6').replace(/⁹/g, '^9').replace(/¹²/g, '^12').replace(/²/g, '2')
    .replace(/10\*/g, '10^').replace(/\s+/g, '').replace(/cu\.mm|c\.mm|cu\.mm\.?/g, 'cumm').replace(/\.$/, '');
}
const isCountUnit = (unit) => {
  const u = normUnit(unit);
  return !!u && u !== '%' && /cumm|cmm|ul|mm3|\^|thou|\/l$/.test(u);
};
const convertFor = (m, u) => {
  for (const [k, fn] of Object.entries(m.convert || {})) if (normUnit(k) === u) return fn;
  return null;
};

/** True when the report's unit is one this marker knows how to read (blank counts as the standard unit). */
export function unitKnown(markerId, unit) {
  const m = MARKER_MAP[markerId];
  const u = normUnit(unit);
  return !!m && (!u || u === normUnit(m.unit) || !!convertFor(m, u));
}

/** Converts a value to the marker's canonical unit. Unknown units are assumed canonical (or guessed for cell counts). */
export function toCanonical(markerId, value, unit) {
  const m = MARKER_MAP[markerId];
  const v = Number(value);
  if (!m || !Number.isFinite(v)) return null;
  const u = normUnit(unit);
  if (u && u === normUnit(m.unit)) return v;
  const fn = u ? convertFor(m, u) : null;
  if (fn) return Number(fn(v).toFixed(2));
  return m.guess ? Number(m.guess(v).toFixed(2)) : v;
}

/** The reference range printed on the report for this line, in the report's own unit. */
export function labRange(e) {
  const low = Number.isFinite(e?.refLow) ? e.refLow : null;
  const high = Number.isFinite(e?.refHigh) ? e.refHigh : null;
  if (low == null && high == null) return null;
  return { low: low ?? 0, high: high ?? 1000 };
}

/** Judges a value against the lab's printed range. Known markers keep their plain-language notes. */
export function assessByLabRange(value, range, markerId) {
  const m = MARKER_MAP[markerId];
  const v = Number(value);
  if (!range || !Number.isFinite(v)) return null;
  const base = { range, rangeSource: 'lab' };
  const generic = { text: "Outside the range printed on your report. Mention it to your doctor at your next visit.", doctor: false };
  if (v < range.low) return { status: 'low', ...base, ...(m ? m.low || {} : generic) };
  if (v > range.high) return { status: 'high', ...base, ...(m ? m.high || {} : generic) };
  return { status: 'normal', ...base };
}

/** Status of one marker value: { status: 'low'|'normal'|'high', band?, text?, doctor?, rpeCap?, note? }. */
export function assessMarker(markerId, canonicalValue, sex, labRangeCanonical) {
  const m = MARKER_MAP[markerId];
  if (!m || !Number.isFinite(canonicalValue)) return null;
  if (labRangeCanonical) {
    const a = assessByLabRange(canonicalValue, labRangeCanonical, markerId);
    const band = a?.status === 'high' ? (m.bands || []).find((b) => canonicalValue >= b.min)?.label : undefined;
    return band ? { ...a, band } : a;
  }
  const { low, high } = m.ranges(sex);
  const band = (m.bands || []).find((b) => canonicalValue >= b.min)?.label;
  if (canonicalValue < low) return { status: 'low', ...(m.low || {}), range: { low, high } };
  if (canonicalValue > high) return { status: 'high', band, ...(m.high || {}), range: { low, high } };
  return { status: 'normal', range: { low, high } };
}

/**
 * Turns stored lab entries into training adjustments.
 * entries: [{ id?, name, value, unit }] as stored on the profile.
 */
export function analyzeLabs(labs, sex) {
  const results = [];
  const seen = new Set();
  for (const e of labs?.markers || []) {
    const id = validStoredId(e) || matchMarker(e.name, e.unit);
    // A report can print the same test twice (summary + detail page): count it once.
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);
    const ref = labRange(e);
    // Built-in ranges when the unit is understood; otherwise the lab's own printed range.
    const useBuiltIn = id && (unitKnown(id, e.unit) || MARKER_MAP[id].guess || !ref);
    const canonical = useBuiltIn ? toCanonical(id, e.value, e.unit) : ref ? Number(e.value) : null;
    // The report's own printed range takes priority over the app's typical range.
    const refCanonical =
      useBuiltIn && ref
        ? { low: ref.low ? toCanonical(id, ref.low, e.unit) : 0, high: ref.high >= 1000 ? 1000 : toCanonical(id, ref.high, e.unit) }
        : null;
    const a = useBuiltIn ? assessMarker(id, canonical, sex, refCanonical) : assessByLabRange(e.value, ref, id);
    results.push({
      id,
      name: id ? MARKER_MAP[id].name : e.name,
      value: e.value,
      unit: e.unit || (id ? MARKER_MAP[id].unit : ''),
      canonical,
      canonicalUnit: useBuiltIn ? MARKER_MAP[id].unit : ref ? e.unit || '' : null,
      ...(a || { status: 'unknown' }),
    });
  }
  const flagged = results.filter((r) => r.status === 'low' || r.status === 'high');
  const caps = flagged.map((r) => r.rpeCap).filter(Boolean);
  return {
    results,
    flagged,
    rpeCap: caps.length ? Math.min(...caps) : null,
    doctor: flagged.some((r) => r.doctor),
    wantsCardio: flagged.some((r) => r.note === 'cardio'),
    glucose: flagged.some((r) => r.note === 'glucose'),
  };
}

const MAX_MARKERS = 150;

/** A saved id is trusted only if it fits the line: ratios once saved as "HDL" are re-matched. */
function validStoredId(e) {
  const m = typeof e?.id === 'string' ? MARKER_MAP[e.id] : null;
  return m && !!m.derived === isDerivedName(e.name) ? m.id : null;
}

/** "3.5 - 5.2", "< 200", "Upto 30", "> 40" → { low, high }. Null when absent or ambiguous. */
export function parseRefText(text) {
  const t = String(text || '').replace(/[–—−]/g, '-').replace(/,(?=\d{3}\b)/g, '').replace(/(\d*\.?\d+)\s*:\s*1\b/g, '$1').toLowerCase();
  if (!t.trim()) return null;
  const ranges = [...t.matchAll(/(\d*\.?\d+)\s*(?:-|to)\s*(\d*\.?\d+)/g)];
  if (ranges.length === 1) return { low: Number(ranges[0][1]), high: Number(ranges[0][2]) };
  if (ranges.length > 1) return null;
  const hi = [...t.matchAll(/(?:<=?|≤|up\s*to|less than|below|under)\s*(\d*\.?\d+)/g)];
  const lo = [...t.matchAll(/(?:>=?|≥|more than|above|greater than|over)\s*(\d*\.?\d+)/g)];
  if (hi.length + lo.length !== 1) return null;
  return hi.length ? { low: null, high: Number(hi[0][1]) } : { low: Number(lo[0][1]), high: null };
}

export function sanitizeLabs(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.markers)) return null;
  const markers = raw.markers
    .filter((m) => m && typeof m.name === 'string' && m.name.trim() && Number.isFinite(Number(m.value)))
    .slice(0, MAX_MARKERS)
    .map((m) => {
      const unit = typeof m.unit === 'string' ? m.unit.trim().slice(0, 20) : '';
      const id = validStoredId(m) || matchMarker(m.name, unit);
      const num = (x) => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
      let refLow = num(m.refLow ?? m.ref_low);
      let refHigh = num(m.refHigh ?? m.ref_high);
      if (refLow == null && refHigh == null) {
        const parsed = parseRefText(m.refText ?? m.ref_text);
        if (parsed) ({ low: refLow, high: refHigh } = { low: parsed.low, high: parsed.high });
      }
      if (refLow != null && refHigh != null && refLow > refHigh) refLow = refHigh = null;
      return {
        id: id || null,
        name: m.name.trim().slice(0, 80),
        value: Number(m.value),
        unit,
        ...(refLow != null ? { refLow } : {}),
        ...(refHigh != null ? { refHigh } : {}),
      };
    });
  if (!markers.length) return null;
  const date = typeof raw.date === 'string' ? raw.date.slice(0, 20) : '';
  const out = { date, source: raw.source === 'manual' ? 'manual' : 'upload', markers };
  const ai = Array.isArray(raw.aiAdjustments) ? raw.aiAdjustments.filter((x) => typeof x === 'string').map((x) => x.slice(0, 220)).slice(0, 6) : [];
  if (ai.length) out.aiAdjustments = ai;
  return out;
}

export function describeLabsForPrompt(labs, sex) {
  if (!labs?.markers?.length) return 'Not provided';
  const { flagged, results } = analyzeLabs(labs, sex);
  const known = results.filter((r) => r.id);
  const ai = labs.aiAdjustments?.length ? ` | Blood-report analysis suggests: ${labs.aiAdjustments.join('; ')}` : '';
  if (!flagged.length) return `${known.length} markers provided (${labs.date || 'undated'}), all within typical ranges${ai}`;
  return (
    flagged.map((r) => `${r.name} ${r.value} ${r.unit} (${r.status}${r.band ? `, ${r.band}` : ''})`).join('; ') +
    ` [report ${labs.date || 'undated'}]${ai}`
  );
}

// ---- Practical tips (offline fallback; the AI analysis adds personalised ones) --------------------
export const MARKER_TIPS = {
  hemoglobin: { low: ['Eat iron-rich foods (lentils, chickpeas, spinach, red meat, eggs) with vitamin C (lemon, amla, citrus) to boost absorption.', 'Keep tea and coffee away from meals; they block iron absorption.', 'Ask your doctor to check iron, B12 and folate to find the cause.'] },
  ferritin: { low: ['Pair iron-rich meals with vitamin C and avoid tea or coffee within an hour of them.', 'Ask your doctor whether an iron supplement is right for you; do not self-dose.'] },
  hba1c: { high: ['Lift weights 2 to 4 times a week; muscle is the biggest user of blood sugar.', 'Walk 10 to 15 minutes after your largest meals.', 'Swap refined carbs and sugary drinks for whole grains, dal, vegetables and protein.'] },
  fasting_glucose: { high: ['A 10 to 15 minute walk after meals lowers blood sugar spikes.', 'Prioritise sleep; one short night raises next-day glucose.', 'Build meals around protein and fibre; limit sweets and refined flour.'], low: ['Eat a balanced snack 1 to 2 hours before training.'] },
  vitamin_d: { low: ['Get 15 to 20 minutes of midday sun on arms and legs a few times a week.', 'Eat eggs, oily fish or fortified foods.', 'Ask your doctor about a vitamin D supplement and dose.'] },
  vitamin_b12: { low: ['Include eggs, dairy, fish or fortified foods; vegetarians often need a supplement.', 'Ask your doctor about B12 supplements or injections.'] },
  tsh: { high: ['Ask your doctor about a full thyroid panel before reading too much into one value.', 'Judge sessions by effort, not the weight on the bar; energy may vary.'], low: ['Keep sessions moderate until your doctor has reviewed it.'] },
  total_cholesterol: { high: ['Add 150 minutes a week of brisk walking, cycling or swimming.', 'More fibre: oats, dal, fruit, vegetables; fewer fried and processed foods.'] },
  ldl: { high: ['Regular cardio plus strength training both help lower LDL.', 'Cut back on fried food, ghee-heavy and processed snacks; add nuts, oats and fibre.', 'Ask your doctor whether you need more than lifestyle changes.'] },
  hdl: { low: ['Aerobic exercise is one of the few things that raises HDL: aim for 30 minutes most days.', 'Stop smoking if you smoke; it lowers HDL.'] },
  triglycerides: { high: ['Cut sugary drinks, sweets and alcohol; they drive triglycerides up fast.', 'Daily brisk walks and regular training bring them down within weeks.'] },
  crp: { high: ['If you are unwell, rest and recover before training hard.', 'Sleep, a less processed diet and regular moderate exercise lower inflammation over time.'] },
  creatinine: { high: ['Drink enough water, especially around training.', 'Mention any protein powders or creatine you take to your doctor; they can raise this number.'] },
};

export function tipsFor(id, status) {
  return MARKER_TIPS[id]?.[status] || [];
}

// ---- Report history --------------------------------------------------------------------------
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const strList = (a, n, len) => (Array.isArray(a) ? a.map((x) => str(x, len)).filter(Boolean).slice(0, n) : []);

/** AI output is untrusted: keep only short strings in the expected shape. */
export function sanitizeAnalysis(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const overall = ['good', 'mixed', 'needs_attention'].includes(raw.overall) ? raw.overall : 'mixed';
  const markers = Array.isArray(raw.markers)
    ? raw.markers
        .filter((m) => m && typeof m.name === 'string')
        .slice(0, 60)
        .map((m) => ({ name: str(m.name, 80), meaning: str(m.meaning, 400), training: str(m.training, 300), tips: strList(m.tips, 4, 240) }))
    : [];
  const areas = ['nutrition', 'sleep', 'cardio', 'strength', 'lifestyle'];
  const rawTips = raw.lifestyle_tips ?? raw.lifestyleTips;
  const tips = Array.isArray(rawTips)
    ? rawTips.filter((t) => t && typeof t.tip === 'string').slice(0, 10).map((t) => ({ area: areas.includes(t.area) ? t.area : 'lifestyle', tip: str(t.tip, 260) }))
    : [];
  const summary = str(raw.summary, 900);
  if (!summary && !markers.length) return null;
  return {
    overall,
    summary,
    markers,
    lifestyleTips: tips,
    trainingAdjustments: strList(raw.training_adjustments ?? raw.trainingAdjustments, 6, 220),
    doctorQuestions: strList(raw.doctor_questions ?? raw.doctorQuestions, 6, 220),
    generatedAt: Number.isFinite(Number(raw.generatedAt)) ? Number(raw.generatedAt) : Date.now(),
  };
}

export function sanitizeReport(raw) {
  const labs = sanitizeLabs(raw);
  if (!labs) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 40) : `lab_${labs.date || 'undated'}_${Math.random().toString(36).slice(2, 7)}`,
    ...labs,
    date: labs.date && /^\d{4}-\d{2}-\d{2}$/.test(labs.date) ? labs.date : new Date().toISOString().slice(0, 10),
    analysis: sanitizeAnalysis(raw.analysis),
  };
}

/** Oldest first, unique ids, capped. */
export function sanitizeReports(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .map(sanitizeReport)
    .filter((r) => r && !seen.has(r.id) && seen.add(r.id))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-24);
}

/** The latest report in the shape the rest of the app reads from profile.labs (plus the AI's training advice). */
export function latestLabsForProfile(reports) {
  const r = reports.at(-1);
  if (!r) return null;
  return { date: r.date, source: r.source, markers: r.markers, aiAdjustments: r.analysis?.trainingAdjustments || [] };
}

/** Same marker in the previous report, for "since last time". */
export function previousValue(reports, reportIdx, markerId) {
  for (let i = reportIdx - 1; i >= 0; i--) {
    const hit = analyzeLabs(reports[i]).results.find((r) => r.id === markerId && r.canonical != null);
    if (hit) return { value: hit.canonical, date: reports[i].date };
  }
  return null;
}

export function markerSeries(reports, markerId, sex) {
  return reports
    .map((r) => ({ date: r.date, hit: analyzeLabs(r, sex).results.find((x) => x.id === markerId && x.canonical != null) }))
    .filter((x) => x.hit)
    .map((x) => ({ date: x.date, value: x.hit.canonical }));
}
