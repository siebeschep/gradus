-- 2: een account verwijderen mislukte als iemand anders die leerling een groepstaak gaf.
create or replace function intern.taak_voor_update() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  -- De databank maakt "wie" of "door" leeg omdat dat account net verwijderd is: dat is geen aanpassing van een leerling.
  if new.titel = old.titel and new.klaar = old.klaar and new.deadline is not distinct from old.deadline and new.uur is not distinct from old.uur and new.groep_id = old.groep_id
     and (new.wie is not distinct from old.wie or new.wie is null and not exists (select 1 from auth.users where id = old.wie))
     and (new.door is not distinct from old.door or new.door is null and not exists (select 1 from auth.users where id = old.door)) then return new; end if;
  if new.klaar is distinct from old.klaar and old.wie is not null and old.wie <> auth.uid() then
    raise exception 'Enkel % kan deze taak afvinken.', 'de persoon aan wie de taak is toegewezen';
  end if;
  if (new.titel is distinct from old.titel or new.wie is distinct from old.wie or new.deadline is distinct from old.deadline or new.uur is distinct from old.uur)
     and old.door is distinct from auth.uid() and not intern.groep_eigenaar(old.groep_id) then
    raise exception 'Enkel wie de taak maakte kan ze aanpassen.';
  end if;
  return new;
end $$;
