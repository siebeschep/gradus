// axe op de open pagina. Het gekleurde vlak bij aanmelden en instellen is met clip-path uitgesneden; axe ziet dat niet, dus krijgt het tijdens het meten zijn echte maat.
import fs from 'node:fs'; import path from 'node:path'; import { WORTEL } from './nep.mjs'; const bron = fs.readFileSync(path.join(WORTEL, 'node_modules/axe-core/axe.min.js'), 'utf8');
export async function axe(p, regels) {
  if (!await p.evaluate(() => !!window.axe)) await p.evaluate(bron);
  return p.evaluate(async regels => {
    const v = document.getElementById('pvlak'), c = v && /inset\(([^)]*?)(?: round ([^)]*))?\)/.exec(getComputedStyle(v).clipPath), css = v?.style.cssText; if (c) Object.assign(v.style, { transition: 'none', clipPath: 'none', inset: c[1], borderRadius: c[2] || '' });
    const x = await window.axe.run(document, { runOnly: { type: 'rule', values: regels }, rules: Object.fromEntries(regels.map(r => [r, { enabled: true }])) }); if (c) v.style.cssText = css;
    return x.violations.flatMap(v => v.nodes.map(n => `${v.id}: ${n.html.replace(/\s+/g, ' ').slice(0, 160)} (${(n.any[0] || n.all[0] || n.none[0])?.message.slice(0, 130) || ''})`));
  }, regels);
}
