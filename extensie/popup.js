const $ = id => document.getElementById(id);
async function teken() {
  const s = await chrome.storage.local.get(['sleutel', 'voortgang', 'opgehaald']);
  const v = s.voortgang, bezig = v?.bezig && Date.now() - v.tijd < 30000;
  $('balk').hidden = !bezig;
  $('balk').firstElementChild.style.width = (v?.pct || 0) + '%';
  $('nu').hidden = !s.sleutel;
  $('nu').disabled = bezig;
  $('status').textContent = bezig ? `${v.stap}… ${v.pct}%` : v?.fouten?.length ? v.fouten.join(' · ')
    : !s.sleutel ? 'Nog niet gekoppeld. Open Gradus en klik bij Profiel op "Koppel extensie".'
    : s.opgehaald ? 'Bijgewerkt ' + new Date(s.opgehaald).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '. Gradus haalt vanzelf op.' : 'Gekoppeld.';
}
$('open').onclick = () => chrome.tabs.create({ url: APP + '/' });
$('nu').onclick = () => chrome.runtime.sendMessage({ type: 'nu' });
chrome.storage.onChanged.addListener(teken);
teken();
