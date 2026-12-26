// Op Smartschool: onthoudt je schooladres en haalt op wanneer de achtergrond het vraagt.
chrome.runtime.sendMessage({ type: 'bezocht', basis: location.origin }).catch(() => {});
chrome.runtime.onMessage.addListener((b, _, antwoord) => {
  if (b?.type !== 'haal') return;
  antwoord(true);
  gradusHaal(b.opdracht);
});
