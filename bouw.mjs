// Maakt van nieuw/bron.html en de losse bestanden wat online gaat: één stijlbestand en twee scripts, verkleind.
// eerst.js: alles voor het eerste beeld. laat.js: schermen en vensters die je niet meteen nodig hebt. Gebruik: python3 stempel.py
import { buildSync, transformSync } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const N = path.join(path.dirname(fileURLToPath(import.meta.url)), 'nieuw'), lees = f => fs.readFileSync(path.join(N, f), 'utf8'), LAAT = ['foto', 'document', 'school', 'toevoegen', 'vensters', 'instellingen'];
const bron = lees('bron.html'), js = [...bron.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]), css = [...bron.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]), isLaat = f => LAAT.includes(path.basename(f, '.js'));
// De namen op het hoogste niveau blijven staan: de bestanden delen die met elkaar.
const pak = l => transformSync(l.map(f => f.endsWith('supabase.js') ? lees(f) : lees(f).replace(/^/, `/* ${f} */\n`)).join('\n;\n'), { minify: true, charset: 'utf8', legalComments: 'none', target: ['safari16', 'chrome110', 'firefox115'] }).code;
// Tekst en wat errond staat groeit mee met de tekstgrootte van je toestel. In de bron schrijven we gewoon px; hier worden dat rem (tekst, hoogtes) en em (breekpunten).
// Vierkantjes en rondjes (even breed als hoog) houden hun maat: dan blijft er bij grote tekst plaats over voor de tekst zelf.
// Een gsm die plat ligt, krijgt de opmaak van de gsm, ook al is hij breder dan 820 px.
export const LIGGEND = '(orientation:landscape) and (pointer:coarse) and (max-height:520px)';
const rem = (t, e = 'rem') => t.replace(/(?<![\w.-])(\d*\.?\d+)px/g, (_, n) => +(n / 16).toFixed(5) + e), r5 = x => +x.toFixed(4);
// Grote titels groeien wat minder dan gewone tekst (32 px wordt 50, niet 64), en van een hoogte groeit enkel wat de tekst nodig heeft: één regel, of twee bij hogere vakken.
const letter = t => t.replace(/(?<![\w.-])(\d*\.?\d+)px/g, (_, n) => n <= 18 ? r5(n / 16) + 'rem' : `calc(1.125rem + ${r5(n - 18)}px)`);
const hoog = n => { const regels = n >= 56 ? 2.4 : 1.3; return `calc(${regels}rem + ${r5(n - regels * 16)}px)`; };
// De maten van het systeem (var(--t15), --s8, --h16, --k44) worden hier gewone px: zo groeit alles met de tekst mee zoals voordien.
function meegroeien(css) {
  css = css.replace(/var\(--([tshk])(\d+)\)/g, '$2px').replaceAll('var(--rond)', '999px');
  css = css.replace(/@media([^{]+)\{/g, (_, q) => '@media ' + q.trim().split(/\s*,\s*/).flatMap(d => d.includes('/*vast*/') ? [d.replace('/*vast*/', '')] : /\(max-width:820px\)/.test(d) ? [d, d.replace('(max-width:820px)', LIGGEND)] : /\(min-width:\d+px\)/.test(d) ? [d + ' and (pointer:fine)', d + ' and (min-height:520.1px)'] : [d]).map(d => rem(d, 'em')).join(',') + '{');
  return css.replace(/(?<=[{};]\s*)(font-size|font|--t\d+|height|min-height|max-height|line-height|top|--kiesh):([^;{}]*\dpx[^;{}]*)(?=[;}])/g, (heel, naam, w, plek, alles) => {
    if (/^(font-size|font|--t\d+|line-height|--kiesh)$/.test(naam)) return `${naam}:${w.replace(/\(100vw - \d+px\)|-?\d*\.?\d+px/g, x => x[0] === '(' ? x : /[*(]/.test(w) && naam !== 'font-size' ? rem(x) : letter(x))}`;
    if (naam === 'top' || !/^\d+px$/.test(w.trim()) || parseFloat(w) < 26) return heel; // enkel een gewone hoogte van iets waar tekst in kan staan
    const begin = alles.lastIndexOf('{', plek), regel = alles.slice(begin, alles.indexOf('}', plek)); if (/[{;]\s*(?:min-)?width:[\d.]+px/.test(regel)) return heel;
    return `${naam}:${hoog(parseFloat(w))}`;
  });
}
const uit = { 'eerst.js': pak(js.filter(f => !isLaat(f))), 'laat.js': pak(js.filter(isLaat)), 'stijl.css': transformSync(meegroeien(css.map(lees).join('\n')), { loader: 'css', minify: true, charset: 'utf8', target: ['safari16', 'chrome110', 'firefox115'] }).code.replace(/url\(["']?(letter[\w-]*\.woff2)["']?\)/g, 'url(../$1)') };
const versie = createHash('sha256').update(bron + lees('voorbeeld.js') + Object.values(uit).join('')).digest('hex').slice(0, 12); fs.mkdirSync(path.join(N, 'pak'), { recursive: true });
uit['voorbeeld.js'] = pak(['voorbeeld.js']); // enkel geladen bij ?voorbeeld
for (const [f, t] of Object.entries(uit)) fs.writeFileSync(path.join(N, 'pak', f), t);
let eersteCss = true; const html = bron.replace('<!doctype html>', '<!doctype html><!-- Gemaakt door bouw.mjs uit bron.html: pas dat bestand aan, niet dit. -->').replace('<meta name="versie" content="">', `<meta name="versie" content="${versie}"><meta name="laat" content="pak/laat.js?v=${versie}"><script>if(/[?&]voorbeeld\\b/.test(location.search)){document.documentElement.classList.add("alsvoorbeeld");document.write('<script src="pak/voorbeeld.js?v=${versie}" defer><\\/script>')}</script><script src="pak/eerst.js?v=${versie}" defer></script>`)
  .replace(/<link rel="stylesheet" href="[^"]+">/g, () => eersteCss ? (eersteCss = false, `<link rel="stylesheet" href="pak/stijl.css?v=${versie}">`) : '').replace(/<script src="[^"]+"><\/script>/g, '');
fs.writeFileSync(path.join(N, 'index.html'), html); fs.writeFileSync(path.join(N, 'versie.json'), JSON.stringify({ versie }) + '\n');
// Functies op de server rekenen met dezelfde bestanden als de app.
const W = path.dirname(N), uitW = f => fs.readFileSync(path.join(W, f), 'utf8');
for (const [map, bron, uit, nodig] of [['meldingen', 'rekenen.bron.js', 'rekenen.mjs', ['reken.js', 'vaknaam.js', 'semester.js', 'punteffect.js']], ['agenda', 'ics.bron.js', 'ics.mjs', ['vaknaam.js']]]) {
  const F = path.join(W, 'server/functies', map);
  fs.writeFileSync(path.join(F, uit), `// Gemaakt door bouw.mjs: pas ${bron} of de bestanden van de app aan, niet dit.\n` + buildSync({ stdin: { contents: [...nodig.map(uitW), fs.readFileSync(path.join(F, bron), 'utf8')].join('\n;\n').replace(/^if \(typeof module[^\n]*$/m, '') }, bundle: true, format: 'esm', write: false, minifyWhitespace: true, minifySyntax: true, charset: 'utf8', treeShaking: true }).outputFiles[0].text);
}
