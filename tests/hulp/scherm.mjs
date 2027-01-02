// Opent de app uit deze map in Chromium, met de nagemaakte Supabase erachter. Het echte internet wordt nooit gebruikt.
import { chromium, devices } from 'playwright'; import fs from 'node:fs'; import path from 'node:path'; import { WORTEL } from './nep.mjs';
export const APP = 'https://siebeschep.github.io/gradus', DB = 'https://ngcmkmyybqgtjmcjgpjo.supabase.co', SLEUTEL = 'sb-ngcmkmyybqgtjmcjgpjo-auth-token';
const SOORT = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', wasm: 'application/wasm' };
export const GSM = (() => { const { defaultBrowserType, ...d } = devices['iPhone 14 Pro']; return { ...d, viewport: { width: 393, height: 852 } }; })(), LAPTOP = { viewport: { width: 1408, height: 760 } };
export const akkoord = /const PRIVACY = '([^']+)'/.exec(fs.readFileSync(path.join(WORTEL, 'nieuw/app.js'), 'utf8'))[1];
export async function browser(letter) { return chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: letter ? ["--blink-settings=defaultFontSize=" + letter] : [] }); }
export async function open(b, N, { toestel = LAPTOP, wie, email, pad = '/nieuw/', tijd, uitleg = false, beginscherm = true, appvraag = false, voor, traag } = {}) {
  const c = await b.newContext({ ...toestel, locale: 'nl-BE', timezoneId: 'Europe/Brussels' }), S = { fouten: [], ontbreekt: [], vragen: [], stuk: null, traag, c };
  await c.route(/^https?:/, r => r.abort());
  await c.route(APP + '/**', r => { let p = decodeURIComponent(new URL(r.request().url()).pathname.replace(/^\/gradus/, '')); if (p.endsWith('/')) p += 'index.html'; const f = path.join(WORTEL, p); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { S.ontbreekt.push(p); return r.fulfill({ status: 404, body: '' }); } return r.fulfill({ body: fs.readFileSync(f), contentType: SOORT[p.split('.').pop()] || 'text/plain' }); });
  await c.route(DB + '/**', async r => {
    const v = r.request(), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }; if (v.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    let lijf; try { lijf = v.postDataJSON(); } catch (_) {} S.vragen.push({ methode: v.method(), url: v.url().slice(DB.length), lijf }); if (S.stuk?.(v)) return r.abort('internetdisconnected');
    if (S.traag?.vast(v)) await S.traag.los; // de server antwoordt niet, tot de test dat toelaat
    const a = await N.antwoord({ methode: v.method(), url: v.url(), kop: v.headers(), lijf }); await r.fulfill({ status: a.status, body: a.body, headers: { ...a.headers, ...H } }).catch(() => {});
  });
  await c.addInitScript(([k, s, u, g]) => { if (s && !sessionStorage.getItem('gezet')) { localStorage.setItem(k, s); sessionStorage.setItem('gezet', '1'); } if (!u) localStorage.setItem('gradus-uitleg-weg', '1'); if (g) localStorage.setItem('gradus-appvraag', g); }, [SLEUTEL, wie ? JSON.stringify(N.sessie(wie, email || Object.entries(N.gebruikers).find(x => x[1] === wie)?.[0])) : null, uitleg, appvraag ? '' : wie || '']); // de vraag over meldingen na het installeren: enkel waar een test ze wil zien
  if (beginscherm) await c.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); // op een gsm staat Gradus op het beginscherm
  if (voor) await voor(c); const pg = await c.newPage(); pg.on('pageerror', e => S.fouten.push(e.message)); if (tijd) await pg.clock.install({ time: new Date(tijd) }); await pg.goto(APP + pad); await pg.waitForTimeout(300); if (tijd) await pg.clock.runFor(2500); await pg.waitForTimeout(tijd ? 500 : 1800); return Object.assign(S, { pg, sluit: () => c.close() });
}
