do $migratie$
declare f text; oud text;
begin
  f := pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure);
  oud := f;
  f := replace(f, $a$and not (verborgen and smartschool);$a$, $b$and not (verborgen and (smartschool or coalesce(w->>'type', '') ~* 'toets|proef|examen'));$b$);
  if f = oud then raise exception 'aanpassen mislukt'; end if;
  execute f;
end $migratie$;
