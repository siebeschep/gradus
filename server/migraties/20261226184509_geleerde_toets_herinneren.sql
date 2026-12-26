-- 2: een toets die je al geleerd hebt (afgevinkt), blijft in de herinnering staan: je hebt ze nog altijd. Een afgewerkte taak niet.
do $migratie$
declare f text; oud text; k constant text := $a$coalesce(w->>'klaar', 'false') <> 'true'$a$; n int;
begin
  oud := pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure);
  n := (length(oud) - length(replace(oud, k, ''))) / length(k);
  if n <> 2 then raise exception 'plan_meldingen ziet er anders uit dan verwacht (% keer)', n; end if;
  f := replace(oud, k, $b$(coalesce(w->>'klaar', 'false') <> 'true' or coalesce(w->>'type', '') ~* 'toets|proef|examen' or coalesce(w->>'afkorting', '') = 'TO')$b$);
  execute f;
end $migratie$;
