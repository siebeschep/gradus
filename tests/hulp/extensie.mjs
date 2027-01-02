// De echte extensie, in een nagemaakte Chrome met een nagemaakte Smartschool. De databank is de nagemaakte Supabase.
import vm from 'node:vm'; import fs from 'node:fs'; import path from 'node:path'; import { webcrypto } from 'node:crypto'; import { JSDOM } from 'jsdom'; import { WORTEL } from './nep.mjs';
const MAP = path.join(WORTEL, 'extensie'), lees = f => fs.readFileSync(path.join(MAP, f), 'utf8');
export class School {
  constructor(basis = 'https://school.smartschool.be') { Object.assign(this, { basis, wie: null, punten: {}, planner: {}, berichten: {}, vragen: [], stukVeld: false }); }
  html() { return this.wie ? `<html><script>var SMSC={vars:{"authenticatedUser":{"id":"${this.wie}","name":"x"}}}</script></html>` : '<html>login</html>'; }
  async antwoord(url, o = {}) {
    const u = new URL(url), p = u.pathname, w = this.wie; this.vragen.push(p + u.search); await this.bij?.(p);
    const j = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } }), t = (x, s = 200) => new Response(x, { status: s });
    if (!w) { const r = t(this.html()); Object.defineProperty(r, 'redirected', { value: true }); Object.defineProperty(r, 'url', { value: this.basis + '/login' }); return r; }
    if (p === '/' && !u.searchParams.has('module')) return t(this.html());
    if (p === '/results/api/v1/evaluations/') return j(+u.searchParams.get('pageNumber') > 1 ? [] : (this.punten[w] || []).map(x => ({ identifier: x.id, name: x.titel, date: x.datum || '2026-12-10', graphic: this.stukVeld ? { omschrijving: x.score } : { description: x.score }, component: { abbreviation: x.onderdeel || 'DW' }, courses: [{ name: x.vak || 'Wiskunde' }], period: { name: x.periode || 'Semester 1' } })));
    if (p.startsWith('/results/api/v1/evaluations/')) return j({ details: { centralTendencies: [] } });
    if (p.startsWith('/results/api/v1/reports')) return j([]);
    if (p.startsWith('/planner/')) return j(p.endsWith(w) && new Date(u.searchParams.get('from')) <= new Date('2026-12-15') && new Date(u.searchParams.get('to')) > new Date('2026-12-15') ? this.planner[w] || [] : []);
    if (u.searchParams.get('file') === 'dispatcher') { const c = String(o.body), X = d => `<?xml version="1.0"?><server><response><status>ok</status><actions><action><data>${d}</data></action></actions></response></server>`, l = this.berichten[w] || []; return t(/message\+list|message list/.test(c) ? X('<messages>' + l.map(b => `<message><id>${b.id}</id><from>${b.van}</from><subject>${b.onderwerp}</subject><date>2026-12-20 10:00</date><status>1</status><attachment>0</attachment></message>`).join('') + '</messages>') : X(`<message><body>Tekst van ${w}</body></message>`)); }
    if (p === '/Topnav/getCourseConfig') return j({ own: [] });
    if (/Downloaden/.test(p) || u.searchParams.get('file') === 'download') return t('bestand van ' + w);
    return t('', 404);
  }
}
export function chromeMet(N, school, begin = {}) {
  const data = { basis: school.basis, ...begin }, luister = [], kloon = x => x === undefined ? x : JSON.parse(JSON.stringify(x)), veranderd = [], E = { data, bezig: 0, schoolbestand: [], pagina: null };
  const fetch_ = async (url, o = {}) => {
    if (String(url).startsWith(school.basis) || /\.smartschool\.be/.test(url)) return school.antwoord(url, o);
    if (/functions\/v1\/schoolbestand/.test(url)) { E.schoolbestand.push(JSON.parse(o.body)); return new Response(JSON.stringify({ url: 'https://ngcmkmyybqgtjmcjgpjo.supabase.co/upload' })); }
    if (/supabase\.co\/upload/.test(url)) return new Response('{}');
    const a = await N.antwoord({ methode: o.method || 'GET', url, kop: {}, lijf: o.body ? JSON.parse(o.body) : null }); return new Response(a.body || null, { status: a.status, headers: a.headers });
  };
  const stuur = async (b, afzender) => { let uit; for (const l of luister) { await new Promise(k => { const r = l.f(kloon(b), afzender, x => { uit = x; k(); }); if (r !== true) k(); }); } return uit; };
  const chroom = wie => ({
    runtime: { id: 'gradus', getURL: x => 'chrome-extension://gradus/' + x, getManifest: () => JSON.parse(lees('manifest.json')), onMessage: { addListener: f => luister.push({ wie, f }) }, onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onConnect: { addListener() {} },
      sendMessage: async b => { let uit; for (const l of luister.filter(l => l.wie !== wie)) await new Promise(k => { const r = l.f(kloon(b), { id: 'gradus', url: 'chrome-extension://gradus/offscreen.html' }, x => { uit = x; k(); }); if (r !== true) k(); }); return uit; } },
    storage: { local: { get: async k => kloon(k === null || k === undefined ? data : Object.fromEntries((Array.isArray(k) ? k : typeof k === 'string' ? [k] : Object.keys(k)).filter(x => x in data).map(x => [x, data[x]]))), set: async w => { Object.assign(data, kloon(w)); }, remove: async k => { for (const x of [].concat(k)) delete data[x]; } }, onChanged: { addListener: f => veranderd.push(f) } },
    alarms: { create() {}, onAlarm: { addListener() {} } }, tabs: { query: async () => [], sendMessage: async () => {} }, scripting: { executeScript: async () => [{}] }, action: { setBadgeText() {}, setBadgeBackgroundColor() {}, setTitle() {} },
    offscreen: { hasDocument: async () => !!E.pagina, createDocument: async () => { const d = new JSDOM('<html></html>', { url: 'https://uit.test/', runScripts: 'outside-only' }); const w = d.window; Object.assign(w, { fetch: fetch_, chrome: chroom('pagina'), Response, TextDecoder }); w.console = { ...console, warn() {} }; for (const f of ['basis.js', 'lees.js', 'meer.js', 'rapport.js', 'haal.js', 'offscreen.js']) w.eval(lees(f)); w.eval('var pdfjsLib = {}'); E.pagina = w; } }
  });
  const ctx = vm.createContext({ console: { ...console, warn() {} }, chrome: chroom('achter'), fetch: fetch_, URL, URLSearchParams, TextEncoder, setTimeout, clearTimeout, setInterval, clearInterval, Response, Blob, crypto: webcrypto, btoa, location: new URL('chrome-extension://gradus/background.js') });
  ctx.self = ctx; ctx.importScripts = (...l) => l.forEach(f => vm.runInContext(lees(f), ctx)); vm.runInContext(lees('background.js'), ctx); E.ctx = ctx;
  const rust = async () => { for (let i = 0; i < 400; i++) { await new Promise(r => setTimeout(r, 15)); if (data.voortgang && !data.voortgang.bezig && i > 3) break; } await new Promise(r => setTimeout(r, 60)); await vm.runInContext('keten', ctx); };
  E.koppel = async sleutel => { for (const l of luister.filter(l => l.wie === 'achter')) await new Promise(k => { if (l.f({ type: 'koppel', sleutel }, { id: 'gradus', tab: { id: 1 }, url: 'https://siebeschep.github.io/gradus/nieuw/' }, k) !== true) k(); }); await rust(); };
  E.haal = async (volledig = false) => { delete data.voortgang; vm.runInContext(`start(${volledig})`, ctx); await rust(); return data.voortgang; };
  E.klaarzetten = () => vm.runInContext('klaarzetten(true)', ctx); E.rust = rust; return E;
}
