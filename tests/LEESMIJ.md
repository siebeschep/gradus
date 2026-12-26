# Tests

Alles draait met een lokale, lege databank en verzonnen accounts. Er gaat niets naar de echte databank, naar Smartschool of naar internet.

- `tests/*.test.mjs`: puntenberekening, synchroniseren, afscherming tussen gebruikers, account verwijderen, groepen, de extensie met een nagemaakte Smartschool.
- `tests/ui/*.test.mjs`: de app zelf in Chromium, op gsm- en laptopformaat, met echte klikken.
- `tests/hulp/`: de nagemaakte Supabase, browser en extensie. `tests/db/` bouwt de databank uit `server/migraties/`.

## Zelf draaien

Nodig: Node 22 en Postgres 16 op je eigen computer, met een gebruiker die databanken mag maken.

```
npm ci
npx playwright install chromium
npm test
npm run test:ui
```

Bij elke push draaien ze vanzelf op GitHub (zie `.github/workflows/tests.yml`).
