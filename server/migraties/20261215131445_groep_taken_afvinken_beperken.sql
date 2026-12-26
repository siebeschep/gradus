create or replace function intern.taak_voor_update() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if new.klaar is distinct from old.klaar and old.wie is not null and old.wie <> auth.uid() then
    raise exception 'Enkel % kan deze taak afvinken.', 'de persoon aan wie de taak is toegewezen';
  end if;
  if (new.titel is distinct from old.titel or new.wie is distinct from old.wie or new.deadline is distinct from old.deadline or new.uur is distinct from old.uur)
     and old.door is distinct from auth.uid() and not intern.groep_eigenaar(old.groep_id) then
    raise exception 'Enkel wie de taak maakte kan ze aanpassen.';
  end if;
  return new;
end $$;
revoke all on function intern.taak_voor_update() from public, anon, authenticated;
drop trigger if exists taak_voor_update on public.groep_taken;
create trigger taak_voor_update before update on public.groep_taken for each row execute function intern.taak_voor_update();
