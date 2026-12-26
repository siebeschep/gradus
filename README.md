# Gradus

- `nieuw/`: de app. De hoofdmap stuurt ernaar door.
- `beheer/`: de beheerapp.
- `data.js`, `reken.js`, `vaknaam.js`, `config.js`, `supabase.js`, `sw.js`, `katex/`: gedeeld door de app en de beheerapp.
- `extensie/`: de Chrome-extensie.
- `server/`: migraties en serverfuncties. Geheime sleutels staan enkel in Supabase.
- `tests/`: automatische tests, zie `tests/LEESMIJ.md`.

Na elke wijziging: `python3 stempel.py`.
