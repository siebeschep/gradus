// 20 en 21: hoeken, tekst, ruimte en knoppen gebruiken enkel de vaste maten uit stijl.css. Een nieuwe losse maat wordt hier tegengehouden.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const lees = f => readFileSync(new URL('../nieuw/' + f, import.meta.url), 'utf8'), PX = /(?<![\w.#-])-?(\d*\.?\d+)px\b/g;
const regels = function* () { for (const f of ['stijl.css', 'oud.css', 'groot.css']) for (const [, sel, b] of lees(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) { if (/^\s*(from|to|[\d.]+%)/.test(sel)) continue; for (const [, p, v] of b.matchAll(/(?<![\w-])([a-z-]+):([^;}]+)/g)) yield [f, sel.trim().slice(-60), p, v]; } };
const mis = (past, mag) => { const l = []; for (const [f, sel, p, v] of regels()) if (past(p, v, sel)) for (const [, n] of v.matchAll(PX)) if (!mag(+n, v)) l.push(`${f} ${sel}: ${p}:${v}`); return l; };
test('20: het systeem heeft precies deze maten', () => {
  const s = lees('stijl.css'), van = l => [...s.matchAll(new RegExp(`--${l}(\\d+):(\\d+)px`, 'g'))].map(m => (assert.equal(m[1], m[2]), +m[1]));
  assert.deepEqual([van('h'), van('t'), van('s'), van('k')], [[8, 12, 16, 20, 28], [13, 15, 17, 20, 28, 36], [4, 8, 12, 16, 24, 32], [36, 44, 52]]);
});
// Een streepje of balkje (tot 6 px) mag een eigen hoek hebben.
test('20: geen losse hoeken', () => assert.deepEqual(mis(p => /^border.*radius$/.test(p), (n, v) => n <= 6 || /var\(--s\)/.test(v)), []));
// Grote cijfers (vanaf 38 px) en tekst die met het scherm meegroeit (min, clamp, calc) mogen afwijken.
test('20: geen losse tekstgroottes', () => assert.deepEqual(mis(p => p === 'font-size', (n, v) => n >= 38 || /min\(|clamp\(|calc\(/.test(v)), []));
// Tot 2 px is een fijne lijn, vanaf 40 px is het plaats voor iets anders (het menu bijvoorbeeld).
test('21: geen losse ruimte', () => assert.deepEqual(mis(p => /^(padding|margin)(-|$)|^((row|column)-)?gap$/.test(p), n => n <= 2.5 || n >= 40), []));
test('21: knoppen en velden zijn 36, 44 of 52 hoog', () => assert.deepEqual(mis((p, v, sel) => /^(min-)?height$/.test(p) && /^[\d.]+px$/.test(v.trim()) && !/textarea/.test(sel) && /(\.knop|\.nfin|\.nupil|\.deelknop|\.seg button|\.nfknoppen \.knop)$/.test(sel), n => n < 34), []));
