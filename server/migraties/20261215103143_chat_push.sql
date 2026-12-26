alter table public.notificaties drop constraint notificaties_soort_check;
alter table public.notificaties add constraint notificaties_soort_check check (soort = any (array['taken','nieuw','studie','week','beheer','examen','admin','chat']));

create or replace function intern.chat_melding() returns trigger language plpgsql security definer set search_path = '' as $f$
declare g record;
begin
  select naam into g from public.groepen where id = new.groep_id;
  if g is null then return new; end if;
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select l.user_id, 'chat', left(g.naam, 120), 'Nieuw bericht', 'groepen', 'chat:' || new.groep_id
  from public.groep_leden l
  where l.groep_id = new.groep_id and l.user_id <> new.user_id and not l.stil
    and not exists (select 1 from public.blokkades b where (b.user_id = l.user_id and b.geblokkeerd = new.user_id) or (b.user_id = new.user_id and b.geblokkeerd = l.user_id))
    and intern.aan(l.user_id, 'groepen') and intern.aan(l.user_id, 'meldingen')
  on conflict (user_id, sleutel) do update set verzonden = null, gelezen = false, aangemaakt = now()
    where public.notificaties.aangemaakt < now() - interval '2 minutes';
  return new;
end $f$;
revoke all on function intern.chat_melding() from public, anon, authenticated;
drop trigger if exists chat_melding on public.berichten;
create trigger chat_melding after insert on public.berichten for each row execute function intern.chat_melding();
