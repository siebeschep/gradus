-- 21: meldingen over nieuwe punten en over nieuwe berichten kan je apart aan- en uitzetten.
-- Wie nog niets koos, houdt zijn oude keuze ('nieuw' gold voor allebei). Er verandert geen enkele rij.
create or replace function intern.meld_nieuw() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
    select q.user_id, 'nieuw', left('Nieuw' || (case when count(*) > 1 then 'e punten' else ' punt' end) || ' voor ' || q.vak, 120), '', 'punten', 'punt:' || md5(string_agg(q.id, ',' order by q.id))
    from (select n.user_id, n.id, coalesce(nullif(n.bron->>'vak', ''), 'een vak') vak from nieuwe n
          where n.soort = 'punt' and n.bron is not null and left(n.bron->>'datum', 10) >= to_char(now() - interval '14 days', 'YYYY-MM-DD')) q
    where exists (select 1 from public.koppelingen k where k.user_id = q.user_id and k.gemaakt < now() - interval '1 hour')
      and coalesce((select (i.data->'meld'->>'nieuw')::boolean from public.instellingen i where i.user_id = q.user_id), true)
      and intern.aan(q.user_id, 'meldingen') and intern.aan(q.user_id, 'punten')
    group by q.user_id, q.vak
    on conflict do nothing;

    insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
    select n.user_id, 'nieuw', case when count(*) > 1 then count(*) || ' nieuwe berichten' else 'Nieuw bericht' end, '', 'berichten', 'bericht:' || md5(string_agg(n.id, ',' order by n.id))
    from nieuwe n
    where n.soort = 'bericht' and n.bron is not null and coalesce(n.bron->>'ongelezen', 'false') = 'true' and left(n.bron->>'datum', 10) >= to_char(now() - interval '3 days', 'YYYY-MM-DD')
      and exists (select 1 from public.koppelingen k where k.user_id = n.user_id and k.gemaakt < now() - interval '1 hour')
      and coalesce((select coalesce(i.data->'meld'->>'berichten', i.data->'meld'->>'nieuw')::boolean from public.instellingen i where i.user_id = n.user_id), true)
      and intern.aan(n.user_id, 'meldingen') and intern.aan(n.user_id, 'berichten')
    group by n.user_id
    on conflict do nothing;
  exception when others then raise warning 'meld_nieuw: %', sqlerrm; -- het ophalen mag nooit mislukken door een melding
  end;
  return null;
end $$;
