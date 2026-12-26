-- 24: stemmen, het gekozen moment en de datum bepaalt de databank zelf. Een taak kan enkel voor een lid van de groep zijn.
create function intern.eigen_datum() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if; -- de demo-groepen vult de server zelf
  new.aangemaakt := now();
  if tg_table_name = 'groep_voorstellen' then new.stemmen := '{}'; new.gekozen := null; if exists (select 1 from jsonb_array_elements(new.opties) o where jsonb_typeof(o) <> 'string' or o #>> '{}' !~ '^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$') then raise exception 'Ongeldig moment.' using errcode = '22023'; end if;
  elsif tg_table_name = 'berichten' then new.verwijderd := false;
  elsif tg_table_name = 'groep_taken' then
    new.klaar := false; if new.wie is not null and not exists (select 1 from public.groep_leden where groep_id = new.groep_id and user_id = new.wie) then raise exception 'Deze persoon zit niet in de groep.' using errcode = '22023'; end if;
  end if;
  return new;
end $$;
revoke all on function intern.eigen_datum() from public, anon, authenticated;
create trigger eigen_datum before insert on public.berichten for each row execute function intern.eigen_datum();
create trigger eigen_datum before insert on public.groep_taken for each row execute function intern.eigen_datum();
create trigger eigen_datum before insert on public.groep_voorstellen for each row execute function intern.eigen_datum();
create trigger eigen_datum before insert on public.groep_links for each row execute function intern.eigen_datum();
create trigger eigen_datum before insert on public.groep_bestanden for each row execute function intern.eigen_datum();
create trigger eigen_datum before insert on public.gedeelde_notities for each row execute function intern.eigen_datum();

create function intern.voorstel_voor_update() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and new.gekozen is distinct from old.gekozen and new.gekozen is not null and not old.opties ? new.gekozen then raise exception 'Dit moment staat niet in het voorstel.' using errcode = '22023'; end if;
  return new;
end $$;
create function intern.taak_wie() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and new.wie is distinct from old.wie and new.wie is not null and not exists (select 1 from public.groep_leden where groep_id = new.groep_id and user_id = new.wie) then raise exception 'Deze persoon zit niet in de groep.' using errcode = '22023'; end if;
  return new;
end $$;
revoke all on function intern.voorstel_voor_update(), intern.taak_wie() from public, anon, authenticated;
create trigger voorstel_voor_update before update of gekozen on public.groep_voorstellen for each row execute function intern.voorstel_voor_update();
create trigger taak_wie before update of wie on public.groep_taken for each row execute function intern.taak_wie();
