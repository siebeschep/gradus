-- 19: wanneer iets voor het eerst binnenkwam, los van latere wijzigingen. Zo wordt een oud punt niet opnieuw "Nieuw".
-- Bestaande rijen blijven leeg: bij hun eerstvolgende wijziging nemen ze het tijdstip van toen over.
alter table public.items add column toegevoegd timestamptz;
alter table public.items alter column toegevoegd set default now();
create function intern.toegevoegd_vast() returns trigger language plpgsql security definer set search_path = '' as $$ begin new.toegevoegd := coalesce(old.toegevoegd, old.bijgewerkt); return new; end $$;
revoke all on function intern.toegevoegd_vast() from public, anon, authenticated;
create trigger toegevoegd_vast before update on public.items for each row execute function intern.toegevoegd_vast();
