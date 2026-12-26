chrome.runtime.onMessage.addListener((b, _, antwoord) => {
  if (b?.type !== 'haal-stil') return;
  antwoord(true);
  gradusHaal(b.opdracht);
});
