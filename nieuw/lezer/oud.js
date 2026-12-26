// Draait apart van de app (worker): een vreemd bestand kan hier niets aan Gradus veranderen.
// Leest rekenbladen (xlsx, xls, ods, csv) en haalt de tekst uit oude Word- en PowerPoint-bestanden.
importScripts('xlsx.min.js', 'jszip.min.js');
// SheetJS 0.18.5 heeft twee bekende zwaktes bij kwaadaardige bestanden. Tot er een nieuwere versie in staat, sluit dit ze af: niets kan nog aan de basis van JavaScript iets toevoegen,
// en een bestand dat blijft rekenen wordt na een minuut gestopt (docWerker). De werker heeft ook geen toegang tot je account.
delete Object.prototype.__proto__; for (const x of [Object, Array, Function, String, Number]) Object.preventExtensions(x.prototype);
const MAXRIJ = 2000, MAXKOL = 100, MAXCEL = 40000;
const kenmerk = (s, n) => new RegExp(`\\b${n}="([^"]*)"`).exec(s)?.[1];
const RGB = h => /^[0-9a-f]{8}$/i.test(h || '') ? '#' + h.slice(2) : /^[0-9a-f]{6}$/i.test(h || '') ? '#' + h : '';
const tint = (h, t) => { if (!h || !t) return h; const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).map(v => Math.round(t > 0 ? v + (255 - v) * t : v * (1 + t))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };

// De opmaak (vet, kleuren, uitlijning) staat bij xlsx in aparte lijsten; elke cel verwijst ernaar met een nummer.
async function opmaak(buf) {
  const z = await JSZip.loadAsync(buf), lees = async p => z.file(p) ? z.file(p).async('string') : '';
  const st = await lees('xl/styles.xml'), th = await lees('xl/theme/theme1.xml'), wb = await lees('xl/workbook.xml'), rel = await lees('xl/_rels/workbook.xml.rels');
  const thema = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map(n => { const d = new RegExp(`<a:${n}>([\\s\\S]*?)</a:${n}>`).exec(th)?.[1] || ''; return RGB(kenmerk(d, 'lastClr') || kenmerk(d, 'val')); });
  const kleur = s => { if (!s) return ''; const t = kenmerk(s, 'theme'); return t !== undefined ? tint(thema[+t] || '', +kenmerk(s, 'tint') || 0) : RGB(kenmerk(s, 'rgb')); };
  const blok = n => new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)</${n}>`).exec(st)?.[1] || '', stukken = (s, n) => s.match(new RegExp(`<${n}\\b[^>]*?/>|<${n}\\b[^>]*>[\\s\\S]*?</${n}>`, 'g')) || [];
  const fonts = stukken(blok('fonts'), 'font').map(f => ({ b: /<b\/>|<b val="1"/.test(f), i: /<i\/>|<i val="1"/.test(f), k: kleur(/<color[^>]*>/.exec(f)?.[0]) })), vul = stukken(blok('fills'), 'fill').map(f => /patternType="solid"/.test(f) ? kleur(/<fgColor[^>]*>/.exec(f)?.[0]) : '');
  const stijlen = stukken(blok('cellXfs'), 'xf').map(x => { const f = fonts[+kenmerk(x, 'fontId')] || {}, a = /<alignment[^>]*>/.exec(x)?.[0] || ''; return { b: f.b, i: f.i, k: f.k, v: vul[+kenmerk(x, 'fillId')] || '', a: kenmerk(a, 'horizontal') || '', w: kenmerk(a, 'wrapText') === '1' }; });
  const doel = {}; for (const r of rel.match(/<Relationship\b[^>]*>/g) || []) doel[kenmerk(r, 'Id')] = kenmerk(r, 'Target');
  const cellen = []; for (const s of wb.match(/<sheet\b[^>]*>/g) || []) { const t = (doel[kenmerk(s, 'r:id')] || '').replace(/^\/?xl\//, ''), x = await lees('xl/' + t), m = {}; for (const c of x.matchAll(/<c r="([A-Z]+\d+)"[^>]*? s="(\d+)"/g)) m[c[1]] = +c[2]; cellen.push(m); }
  return { stijlen, cellen };
}
// Excel bewaart getallen op zijn Engels; hier horen ze een komma te hebben.
const nl = w => /[a-z:/]/i.test(w.replace(/E[+-]?\d+$/, '')) ? w : w.replace(/[.,]/g, c => c === '.' ? ',' : '.');
async function blad(buf, csv) {
  const data = csv ? new TextDecoder(csv).decode(buf) : new Uint8Array(buf), wb = XLSX.read(data, { type: csv ? 'string' : 'array', sheetStubs: true, cellStyles: true, dateNF: 'dd/mm/yyyy', sheetRows: MAXRIJ + 1, raw: !!csv });
  let op = null; if (!csv && new Uint8Array(buf)[0] === 0x50) op = await opmaak(buf).catch(() => null);
  let over = MAXCEL; const bladen = [];
  wb.SheetNames.forEach((naam, i) => {
    if (wb.Workbook?.Sheets?.[i]?.Hidden) return; const ws = wb.Sheets[naam], st = op?.cellen[i] || {}; if (!ws?.['!ref']) return bladen.push({ naam, kol: [], rijen: [], samen: [] });
    const r = XLSX.utils.decode_range(ws['!ref']), vol = XLSX.utils.decode_range(ws['!fullref'] || ws['!ref']), rijen = []; let k = Math.min(r.e.c, MAXKOL - 1), laatste = -1, breed = -1;
    for (let y = 0; y <= Math.min(r.e.r, MAXRIJ - 1) && over > 0; y++) {
      const rij = []; for (let x = 0; x <= k; x++) {
        const a = XLSX.utils.encode_cell({ r: y, c: x }), c = ws[a], s = st[a], heeft = c && c.t !== 'z' && (c.w ?? c.v ?? '') !== '';
        if (!heeft && !(s && op.stijlen[s]?.v)) { rij.push(0); continue; }
        const w = heeft ? String(c.w ?? c.v) : ''; rij.push([c?.t === 'n' ? nl(w) : w, c?.t === 'n' ? 1 : 0, s ?? -1]); laatste = y; breed = Math.max(breed, x);
      } rijen.push(rij); over -= k + 1;
    }
    rijen.length = Math.min(rijen.length, laatste + 1); for (const q of rijen) q.length = breed + 1;
    const kol = Array.from({ length: breed + 1 }, (_, x) => { const c = ws['!cols']?.[x]; const w = c?.wpx || (c?.wch ? c.wch * 7 + 5 : 0); return c?.hidden || !w ? 0 : Math.round(Math.max(24, Math.min(480, w * 1.12))); });
    bladen.push({ naam, kol, verborgen: (ws['!cols'] || []).map((c, x) => c?.hidden ? x : -1).filter(x => x >= 0), rijen, samen: (ws['!merges'] || []).filter(m => m.s.r <= laatste && m.s.c <= breed), meer: vol.e.r + 1 > MAXRIJ || over <= 0 });
  });
  return { bladen, stijlen: op?.stijlen || [] };
}

// ---------- oude bestanden van Office (97 tot 2003): enkel de tekst ----------
const teken1252 = new TextDecoder('windows-1252'), teken16 = new TextDecoder('utf-16le');
function word97(cfb) {
  const haal = n => { const f = XLSX.CFB.find(cfb, n); return f && Uint8Array.from(f.content); }, d = haal('WordDocument'); if (!d) return null;
  const v = new DataView(d.buffer), vlag = v.getUint16(10, true); if (vlag & 0x100) throw Object.assign(new Error('wachtwoord'), { name: 'PasswordException' });
  const t = haal(vlag & 0x200 ? '1Table' : '0Table'); if (!t) return null; const tv = new DataView(t.buffer); let p = v.getUint32(0x1A2, true); const eind = p + v.getUint32(0x1A6, true), lengte = v.getUint32(0x4C, true);
  while (p < eind && t[p] === 1) p += 3 + tv.getUint16(p + 1, true); if (t[p] !== 2) return null;
  const n = (tv.getUint32(p + 1, true) - 4) / 12, q = p + 5; let uit = '';
  for (let i = 0; i < n; i++) { const a = tv.getUint32(q + i * 4, true), b = Math.min(tv.getUint32(q + i * 4 + 4, true), lengte); if (a >= lengte || b <= a) continue; const f = tv.getUint32(q + (n + 1) * 4 + i * 8 + 2, true), o = f & 0x3FFFFFFF; uit += f & 0x40000000 ? teken1252.decode(d.subarray(o / 2, o / 2 + b - a)) : teken16.decode(d.subarray(o, o + (b - a) * 2)); }
  return uit.replace(/\x13[^\x14\x15]*\x14?/g, '').replace(/\x15/g, '').replace(/\x07\x07/g, '\n').replace(/\x07/g, '\t').replace(/[\r\x0B]/g, '\n').replace(/\x0C/g, '\n\n').replace(/\x1E/g, '-').replace(/[\x00-\x08\x0E-\x1F]/g, '');
}
function ppt97(cfb) {
  const f = XLSX.CFB.find(cfb, 'PowerPoint Document'); if (!f) return null; const d = Uint8Array.from(f.content), v = new DataView(d.buffer), lijst = [], dia = [];
  const loop = (a, b, doel) => { while (a + 8 <= b) { const kop = v.getUint16(a, true), soort = v.getUint16(a + 2, true), n = v.getUint32(a + 4, true), s = a + 8, e = Math.min(b, s + n);
    if (soort === 0x0FA0) doel()?.push(teken16.decode(d.subarray(s, e))); else if (soort === 0x0FA8) doel()?.push(teken1252.decode(d.subarray(s, e)));
    else if (soort === 0x03F3 && doel.lijst) lijst.push([]); else if (soort === 0x0FF0) { if (kop >> 4 === 0) loop(s, e, Object.assign(() => lijst.at(-1), { lijst: true })); }
    else if (soort === 0x03EE) { const m = []; dia.push(m); loop(s, e, () => m); } else if (soort === 0x03F0 || soort === 0x03F8) { /* notities en modellen niet */ } else if ((kop & 15) === 15) loop(s, e, doel); a = s + n; } };
  loop(0, d.length, () => null); const uit = [];
  for (let i = 0; i < Math.max(lijst.length, dia.length); i++) { const t = [...new Set([...(lijst[i] || []), ...(dia[i] || [])].map(x => x.replace(/[\r\x0B]/g, '\n').replace(/[\x00-\x08\x0E-\x1F]/g, '').trim()).filter(x => x && x !== '*'))]; uit.push(`Dia ${i + 1}\n${t.join('\n')}`); }
  return uit.join('\n\n\n');
}
function rtf(s) {
  const stapel = [], uit = []; let weg = false, uc = 1, sla = 0;
  for (const m of s.matchAll(/\\'([0-9a-f]{2})|\\u(-?\d+) ?|\\([a-z]+)(-?\d+)? ?|\\([^a-z0-9])|([{}])|([^\\{}\r\n]+)/gi)) {
    if (m[6] === '{') stapel.push([weg, uc]); else if (m[6] === '}') [weg, uc] = stapel.pop() || [false, 1];
    else if (m[5] === '*') weg = true; else if (m[3]) { if (/^(fonttbl|colortbl|stylesheet|info|pict|header|footer|generator|object|themedata|datastore|listtable)$/.test(m[3])) weg = true; else if (m[3] === 'uc') uc = +m[4] || 0; else if (!weg) uit.push({ par: '\n', line: '\n', row: '\n', cell: '\t', tab: '\t', emdash: '-', endash: '-', bullet: '•', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”' }[m[3]] || ''); }
    else if (weg) continue; else if (m[1]) { if (sla) sla--; else uit.push(teken1252.decode(Uint8Array.of(parseInt(m[1], 16)))); } else if (m[2]) { uit.push(String.fromCharCode((+m[2] + 65536) % 65536)); sla = uc; } else if (m[7]) { let t = m[7]; if (sla) { t = t.slice(sla); sla = 0; } uit.push(t); } else if (m[5] && /[\\{}]/.test(m[5])) uit.push(m[5]); else if (m[5] === '~') uit.push(' ');
  } return uit.join('');
}
async function odf(buf) {
  const x = await (await JSZip.loadAsync(buf)).file('content.xml').async('string'), lijf = /<office:body>([\s\S]*)<\/office:body>/.exec(x)?.[1] || x; let nr = 0;
  return lijf.replace(/<draw:page\b[^>]*>/g, () => `\n\nDia ${++nr}\n`).replace(/<text:tab\/>/g, '\t').replace(/<text:line-break\/>/g, '\n').replace(/<text:s\b[^>]*\/>/g, ' ').replace(/<\/text:(p|h)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}
const netjes = t => t.replace(/[ \t]+\n/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim();
onmessage = async e => {
  const { soort, buf, csv } = e.data;
  try {
    if (soort === 'blad') return postMessage({ soort: 'blad', ...await blad(buf, csv) });
    if (soort === 'rtf') return postMessage({ soort: 'tekst', tekst: netjes(rtf(teken1252.decode(buf))) });
    if (soort === 'odf') return postMessage({ soort: 'tekst', tekst: netjes(await odf(buf)) });
    const cfb = XLSX.CFB.read(new Uint8Array(buf), { type: 'array' });
    if (XLSX.CFB.find(cfb, 'EncryptedPackage')) throw Object.assign(new Error('wachtwoord'), { name: 'PasswordException' });
    if (XLSX.CFB.find(cfb, 'Workbook') || XLSX.CFB.find(cfb, 'Book')) return postMessage({ soort: 'blad', ...await blad(buf) });
    const t = word97(cfb) ?? ppt97(cfb); postMessage(t === null ? { soort: 'ander' } : { soort: 'tekst', tekst: netjes(t) });
  } catch (f) { postMessage({ fout: f.message || 'fout', naam: /password|encrypt/i.test(f.message) ? 'PasswordException' : f.name }); }
};
