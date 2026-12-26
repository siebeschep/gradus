// Maakt van nieuw/bron.html en de losse bestanden wat online gaat: één stijlbestand en twee scripts, verkleind.
// eerst.js: alles voor het eerste beeld. laat.js: schermen en vensters die je niet meteen nodig hebt. Gebruik: python3 stempel.py
import { transformSync } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const N = path.join(path.dirname(fileURLToPath(import.meta.url)), 'nieuw'), lees = f => fs.readFileSync(path.join(N, f), 'utf8'), LAAT = ['foto', 'document', 'school', 'toevoegen', 'vensters', 'instellingen'];
const bron = lees('bron.html'), js = [...bron.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]), css = [...bron.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]), isLaat = f => LAAT.includes(path.basename(f, '.js'));
// De namen op het hoogste niveau blijven staan: de bestanden delen die met elkaar.
const pak = l => transformSync(l.map(f => f.endsWith('supabase.js') ? lees(f) : lees(f).replace(/^/, `/* ${f} */\n`)).join('\n;\n'), { minify: true, charset: 'utf8', legalComments: 'none', target: ['safari16', 'chrome110', 'firefox115'] }).code;
const uit = { 'eerst.js': pak(js.filter(f => !isLaat(f))), 'laat.js': pak(js.filter(isLaat)), 'stijl.css': transformSync(css.map(lees).join('\n'), { loader: 'css', minify: true, charset: 'utf8', target: ['safari16', 'chrome110', 'firefox115'] }).code.replace(/url\(["']?(letter[\w-]*\.woff2)["']?\)/g, 'url(../$1)') };
const versie = createHash('sha256').update(bron + lees('voorbeeld.js') + Object.values(uit).join('')).digest('hex').slice(0, 12); fs.mkdirSync(path.join(N, 'pak'), { recursive: true });
uit['voorbeeld.js'] = pak(['voorbeeld.js']); // enkel geladen bij ?voorbeeld
for (const [f, t] of Object.entries(uit)) fs.writeFileSync(path.join(N, 'pak', f), t);
let eersteCss = true; const html = bron.replace('<!doctype html>', '<!doctype html><!-- Gemaakt door bouw.mjs uit bron.html: pas dat bestand aan, niet dit. -->').replace('<meta name="versie" content="">', `<meta name="versie" content="${versie}"><meta name="laat" content="pak/laat.js?v=${versie}"><script>if(/[?&]voorbeeld\\b/.test(location.search)){document.documentElement.classList.add("alsvoorbeeld");document.write('<script src="pak/voorbeeld.js?v=${versie}" defer><\\/script>')}</script><script src="pak/eerst.js?v=${versie}" defer></script>`)
  .replace(/<link rel="stylesheet" href="[^"]+">/g, () => eersteCss ? (eersteCss = false, `<link rel="stylesheet" href="pak/stijl.css?v=${versie}">`) : '').replace(/<script src="[^"]+"><\/script>/g, '');
fs.writeFileSync(path.join(N, 'index.html'), html); fs.writeFileSync(path.join(N, 'versie.json'), JSON.stringify({ versie }) + '\n');
