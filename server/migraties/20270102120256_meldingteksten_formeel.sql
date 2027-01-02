-- Twee meldingen in formelere taal. Enkel de tekst verandert, geen gegevens.
do $do$
declare d text; n text; p text[][] := array[['Nog niets geleerd vandaag', 'Nog geen studietijd vandaag'], ['15 minuten focus houdt je streak vast.', 'Studeer 15 minuten om je reeks te behouden.'], ['Maak je boekentas voor morgen', 'Boekentas voor morgen']]; i int;
begin
  d := pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure); n := d;
  for i in 1..3 loop
    if (length(n) - length(replace(n, p[i][1], ''))) / length(p[i][1]) <> 1 then raise exception 'tekst % niet precies één keer gevonden', i; end if;
    n := replace(n, p[i][1], p[i][2]);
  end loop;
  execute n;
end $do$;
