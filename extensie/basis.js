// Werkt zowel op een Smartschool-pagina als onzichtbaar op de achtergrond.
var gradusBasis = location.protocol === 'https:' && location.hostname.endsWith('.smartschool.be') ? location.origin : '';
async function ssFetch(pad, opties) {
  const r = await fetch(new URL(pad, gradusBasis), { credentials: 'include', ...opties });
  if (r.redirected && /\/login/i.test(r.url)) throw new Error('niet aangemeld bij Smartschool');
  return r;
}
