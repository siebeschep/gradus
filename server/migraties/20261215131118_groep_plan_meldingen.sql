create or replace function intern.plan_melding() returns trigger language plpgsql security definer set search_path = '' as $$
declare g record; t text; wie uuid := new.door;
begin
  select naam into g from public.groepen where id = new.groep_id;
  if g is null then return new; end if;
  if tg_table_name = 'groep_voorstellen' then
    if tg_op = 'UPDATE' then
      if new.gekozen is null or new.gekozen is not distinct from old.gekozen then return new; end if;
      t := 'Afspraak gekozen: ' || new.titel;
    else t := 'Nieuwe afspraak voorgesteld: ' || new.titel; end if;
  elsif tg_table_name = 'groep_taken' then t := 'Nieuwe taak: ' || new.titel;
  else t := 'Nieuwe link: ' || new.titel; end if;
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select l.user_id, 'chat', left(g.naam, 120), left(t, 500), 'groepen', 'plan:' || tg_table_name || ':' || new.id || ':' || tg_op
  from public.groep_leden l
  where l.groep_id = new.groep_id and l.user_id is distinct from wie and not l.stil
    and not exists (select 1 from public.blokkades b where (b.user_id = l.user_id and b.geblokkeerd = wie) or (b.user_id = wie and b.geblokkeerd = l.user_id))
    and intern.aan(l.user_id, 'groepen') and intern.aan(l.user_id, 'meldingen')
  on conflict (user_id, sleutel) do nothing;
  return new;
exception when others then return new;
end $$;
revoke all on function intern.plan_melding() from public, anon, authenticated;
drop trigger if exists plan_m_v on public.groep_voorstellen;
drop trigger if exists plan_m_vu on public.groep_voorstellen;
drop trigger if exists plan_m_t on public.groep_taken;
drop trigger if exists plan_m_l on public.groep_links;
create trigger plan_m_v after insert on public.groep_voorstellen for each row execute function intern.plan_melding();
create trigger plan_m_vu after update of gekozen on public.groep_voorstellen for each row execute function intern.plan_melding();
create trigger plan_m_t after insert on public.groep_taken for each row execute function intern.plan_melding();
create trigger plan_m_l after insert on public.groep_links for each row execute function intern.plan_melding();
