// Puntenberekening: 40/60, twee semesters, elk vak even zwaar, en enkel dit schooljaar (11, 12, 22, 26).
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import vm from 'node:vm'; import { readFileSync } from 'node:fs';
const R = createRequire(import.meta.url)('../reken.js'), p = (score, onderdeel, datum = '2026-10-10', x = {}) => ({ vak: 'W', score, onderdeel, datum, ...x }), rond = x => Math.round(x * 100) / 100;
test('40% dagelijks werk en 60% proefwerk, scores samengeteld per deel', () => { const t = R.vakTotaal([p('8/10', 'DW'), p('10/20', 'DW'), p('60/100', 'PW')], 40); assert.equal(t.dw, 60); assert.equal(t.pw, 60); assert.equal(rond(R.vakTotaal([p('10/10', 'DW'), p('50/100', 'PW')], 40).totaal), 70); });
test('zonder proefwerk telt enkel dagelijks werk; formatief en leeg tellen niet', () => { assert.equal(R.vakTotaal([p('7/10', 'DW'), p('', 'DW'), p('0/10', 'DW', undefined, { formatief: 'ja' }), p('1/10', 'DW', undefined, { titel: 'Formatieve toets' })], 40).totaal, 70); assert.equal(R.vakTotaal([p('', 'DW')], 40).totaal, null); });
test('het jaartotaal is het gemiddelde van de twee semesters', () => assert.equal(R.vakTotaal([p('8/10', 'DW', '2026-10-01'), p('30/50', 'DW', '2027-03-01')], 40).totaal, 70));
test('wat moet ik halen', () => { const n = R.nodigVoor([p('5/10', 'DW')], 40, { max: 20, onderdeel: 'PW', datum: '2026-12-01' }, 60); assert.equal(n.status, 'nodig'); assert.equal(n.nodig, 13.5); assert.equal(R.nodigVoor([p('0/10', 'DW')], 40, { max: 10, onderdeel: 'PW', datum: '2026-12-01' }, 70).status, 'onhaalbaar'); });
test('12: enkel volledige woorden zijn een proefwerk', () => {
  for (const x of ['PW', 'pw', 'P.W.', 'EX', 'Ex. 1', 'Proefwerk', 'Proefwerken kerst', 'Examen', 'examens juni']) assert.ok(R.isProefwerk(x), x);
  for (const x of ['DW', 'Extra oefening', 'Experiment', 'Exposé', 'Excursie', 'Examenvoorbereiding', 'Proefwerkje', 'PWA-opdracht', '']) assert.ok(!R.isProefwerk(x), x);
});
// De semester- en schooljaarregels staan in semester.js en gebruiken wat de app geladen heeft.
const regels = (semesters, inst = { school: 's', niveau: 'secundair' }) => { const c = vm.createContext({ perTik: (_, f) => f(), dag0: d => d }); vm.runInContext(readFileSync('semester.js', 'utf8') + readFileSync('nieuw/vakantie.js', 'utf8') + '\nvar inst;', c); c.semesters = semesters; c.inst = inst; return c; };
const dit = [{ start1: '2026-09-01', start2: '2027-01-04', bereik: 'school', doel: 's' }];
test('11: welke punten van dit schooljaar zijn', () => {
  const c = regels(dit), l = ['2026-06-20', '2026-08-31', '2026-09-01', '2027-06-20', ''].map(datum => ({ datum })), van = d => c.vanSchooljaar(l, d).map(x => x.datum).join();
  assert.equal(van('2026-12-26'), '2026-09-01,2027-06-20,'); assert.equal(van('2026-08-31'), '2026-06-20,2026-08-31,'); assert.equal(van('2026-09-01'), '2026-09-01,2027-06-20,'); assert.equal(regels([]).vanSchooljaar(l, '2027-02-01').length, 3);
  const laat = regels([{ ...dit[0], start1: '2026-09-21' }]); assert.equal(laat.schooljaarVan('2026-12-01'), '2026-09-01'); assert.equal(laat.schooljaarVan('2027-09-05'), '2027-09-01'); const vroeg = regels([{ ...dit[0], start1: '2026-08-25' }]); assert.equal(vroeg.schooljaarVan('2026-08-26'), '2026-08-25');
});
test('semester volgens de datums van de school, anders vanaf februari', () => { const c = regels(dit); assert.equal(c.semesterOp('2027-01-03'), 1); assert.equal(c.semesterOp('2027-01-04'), 2); assert.equal(regels([]).semesterOp('2027-01-20'), 1); assert.equal(regels([]).semesterOp('2027-02-01'), 2); });
test('22: afronden springt nooit over 50% of over je doel', () => { const t = (x, d, c) => R.rondVeilig(x, d, c); assert.equal(t(49.6), 49.6); assert.equal(t(49.96), 49.9); assert.equal(t(49.4), 49); assert.equal(t(50), 50); assert.equal(t(50.4), 50); assert.equal(t(50 - 1e-12), 50); assert.equal(t(69.7, 70), 69.7); assert.equal(t(69.97, 70), 69.9); assert.equal(t(69.7), 70); assert.equal(t(70.2, 70), 70); assert.equal(t(72.45, 72.5), 72); assert.equal(t(72.2, 72.1), 72.2); assert.equal(t(49.96, undefined, 1), 49.9); assert.equal(t(61.26, undefined, 1), 61.3); });
test('26: zonder datums voor dit schooljaar gelden dezelfde dag en maand als vorig jaar', () => {
  const c = regels(dit); assert.equal(c.semesterOp('2027-10-01'), 1); assert.equal(c.semesterOp('2028-01-03'), 1); assert.equal(c.semesterOp('2028-01-04'), 2); assert.equal(c.semesterRegel('2028-02-01').geschat, true); assert.equal(c.semesterRegel('2027-02-01').geschat, undefined); assert.equal(c.schooljaarVan('2027-10-01'), '2027-09-01');
  const met = regels([...dit, { start1: '2027-09-01', start2: '2028-01-10', bereik: 'iedereen', doel: null }]); assert.equal(met.semesterOp('2028-01-05'), 1); // echte datums gaan voor
  const zelf = regels([], { school: 's', sem1: '2026-09-01', sem2: '2027-01-20' }); assert.equal(zelf.semesterOp('2028-01-19'), 1); assert.equal(zelf.semesterOp('2028-01-20'), 2);
});
