-- 10: een geblokkeerd account kan niets meer in chat, groepen en uploads, ook niet met een aanmelding die nog even geldig is.
create function intern.actief() returns boolean language sql stable security definer set search_path = '' as $$ select not exists (select 1 from auth.users where id = auth.uid() and banned_until > now()) $$;
grant execute on function intern.actief() to anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['berichten', 'groepen', 'groep_leden', 'groep_bestanden', 'groep_links', 'groep_taken', 'groep_voorstellen', 'gedeelde_notities', 'groep_geweerd', 'klas_aanvragen', 'profielen', 'notitie_fotos'] loop
    execute format('create policy niet_geblokkeerd on public.%I as restrictive for all to authenticated using ((select intern.actief())) with check ((select intern.actief()))', t);
  end loop;
end $$;
create policy niet_geblokkeerd on storage.objects as restrictive for all to authenticated using ((select intern.actief())) with check ((select intern.actief()));
-- De functies die zelf nakijken of je lid bent, kijken het hiermee ook na.
create or replace function intern.lid_van(g uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists(select 1 from public.groep_leden where groep_id=g and user_id=auth.uid()) and intern.actief() $$;
create or replace function intern.groep_eigenaar(g uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.groepen where id = g and eigenaar = auth.uid()) and intern.actief() $$;
-- Een groep maken of ergens lid worden loopt altijd via deze twee tabellen.
create function intern.lid_controle() returns trigger language plpgsql security definer set search_path = '' as $$ begin if not intern.actief() then raise exception 'Je account is geblokkeerd.' using errcode = '42501'; end if; return new; end $$;
revoke all on function intern.lid_controle() from public, anon, authenticated;
create trigger lid_controle before insert on public.groep_leden for each row execute function intern.lid_controle();
create trigger lid_controle before insert on public.groepen for each row execute function intern.lid_controle();
create trigger lid_controle before insert on public.rapporten for each row execute function intern.lid_controle();
