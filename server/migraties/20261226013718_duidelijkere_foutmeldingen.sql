-- 14: duidelijkere meldingen. Enkel de tekst verandert, de rest van de functies blijft zoals ze is.
do $$
declare f text;
begin
  f := pg_get_functiondef('public.groep_toetreden(text)'::regprocedure);
  execute replace(f, 'Deze code bestaat niet.', 'Deze code klopt niet. Kijk ze na of vraag een nieuwe.');
  f := pg_get_functiondef('public.klas_vraag(boolean)'::regprocedure);
  execute replace(f, 'Groepen staan uit.', 'Groepen werken nu even niet. Probeer het later opnieuw.');
end $$;
