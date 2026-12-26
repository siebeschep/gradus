// Werkt zowel op een Smartschool-pagina als onzichtbaar op de achtergrond.
var gradusBasis = location.protocol === 'https:' && location.hostname.endsWith('.smartschool.be') ? location.origin : '';
// Wie is er nu op Smartschool aangemeld? Het nummer staat in de startpagina. Altijd vers ophalen: een tabblad kan nog van iemand anders zijn.
function smscIdUit(html) {
  const t = String(html || '').replace(/\\u([0-9a-fA-F]{4})/g, (_, c) => String.fromCharCode(parseInt(c, 16))).replace(/\\+(["'\/])/g, '$1');
  return /authenticatedUser["']?\s*:\s*\{[\s\S]{0,600}?["']?\bid["']?\s*:\s*["'](\d+_\d+_\d+)["']/.exec(t)?.[1] || '';
}
async function wieAangemeld(basis) {
  const r = await fetch(basis + '/', { credentials: 'include', cache: 'no-store' });
  if (r.redirected && /\/(login|2fa|account-verification)/i.test(r.url)) throw new Error('niet aangemeld bij Smartschool');
  if (!r.ok) throw new Error('fout ' + r.status);
  return smscIdUit(await r.text());
}
async function ssFetch(pad, opties) {
  const r = await fetch(new URL(pad, gradusBasis), { credentials: 'include', ...opties });
  if (r.redirected && /\/login/i.test(r.url)) throw new Error('niet aangemeld bij Smartschool');
  return r;
}
