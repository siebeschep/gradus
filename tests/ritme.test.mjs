// 28: beweging heeft een vast ritme (120, 200 en 320 ms). Losse tijden mogen enkel bij de eerste keer, een grafiek, een klok of iets dat blijft draaien.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
const map = new URL('../nieuw/', import.meta.url), lees = f => readFileSync(new URL(f, map), 'utf8');
const VRIJ = /#pvlak|#pstaven|#pbalk|#lterug|\.rondgat|\.rondkaart|#pvoet|#aanmelden|\.lglijn|\.eerste |\.balklaag|data-beweging|\.revtekst/, tijd = /(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g;
test('28: de drie tijden staan vast en zijn in css en js gelijk', () => {
  const css = lees('stijl.css'), js = lees('beweging.js'); for (const [n, s, ms] of [['tik', '.12s', 120], ['snel', '.2s', 200], ['gewoon', '.32s', 320]]) { assert.ok(css.includes(`--${n}:${s}`), n); assert.ok(js.includes(`${n.toUpperCase()} = ${ms}`), n); }
});
test('28: geen losse tijden in de css', () => {
  const mis = []; for (const f of ['stijl.css', 'oud.css', 'groot.css']) for (const [, sel, b] of lees(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)) { if (VRIJ.test(sel)) continue; for (const [, , soort, v] of b.matchAll(/(?<![\w-])(transition|animation)(-duration)?:([^;}]*)/g)) for (const deel of v.split(/,(?![^(]*\))/)) { if (/var\(--(tik|snel|gewoon)|infinite|1s linear|1\.2s linear/.test(deel)) continue; const t = [...deel.matchAll(tijd)][0]; if (t && parseFloat(t[1]) > 0) mis.push(`${f} ${sel.trim().slice(-50)}: ${deel}`); } }
  assert.deepEqual(mis, []);
});
test('28: geen losse tijden in de code', () => {
  const mis = []; for (const f of readdirSync(map).filter(f => f.endsWith('.js') && f !== 'begin.js')) for (const [r, n] of lees(f).matchAll(/duration: (\d+)/g)) if (+n >= 80 && !(f === 'planner.js' && n === '2600')) mis.push(f + ' ' + r); assert.deepEqual(mis, []);
});
