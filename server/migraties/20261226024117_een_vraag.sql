-- 16: alles wat het openen en de controle nodig hebben in één vraag, met de rechten van wie het vraagt.
-- Een kolom zonder beginwaarde: er verandert geen enkele bestaande rij. Leeg wil zeggen: ouder dan deze migratie.
alter table public.items add column if not exists wijziging xid8;
comment on column public.items.wijziging is 'De transactie die dit item laatst schreef. Zo haalt een toestel enkel op wat sinds zijn vorige vraag veranderde.';
create index if not exists items_wijziging_idx on public.items (user_id, wijziging) where wijziging is not null;
create or replace function intern.wijziging_zet() returns trigger language plpgsql set search_path = '' as $$ begin new.wijziging := pg_catalog.pg_current_xact_id(); return new; end $$;
revoke all on function intern.wijziging_zet() from public, anon, authenticated;
drop trigger if exists wijziging_zet on public.items;
create trigger wijziging_zet before insert or update on public.items for each row execute function intern.wijziging_zet();

-- p_sinds: het merkteken uit het vorige antwoord (leeg = alles). p_vast: per deel de vingerafdruk die je al hebt; enkel een ander deel komt mee.
-- Het merkteken is de oudste transactie die nog liep. Wat toen nog niet af was, komt zo de volgende keer zeker mee.
create or replace function public.gradus_stand(p_sinds text default null, p_vast jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare v_ik uuid := auth.uid(); v_nu pg_snapshot := pg_current_snapshot(); v_sinds xid8; v_uit jsonb; v_delen jsonb; v_vast jsonb; v_n int; v_mijn uuid[];
begin
  if v_ik is null then raise exception 'niet aangemeld' using errcode = '28000'; end if;
  if p_sinds ~ '^\d{1,19}$' then v_sinds := p_sinds::xid8; if v_sinds > pg_snapshot_xmax(v_nu) then v_sinds := null; end if; end if; -- een teruggezette databank telt opnieuw
  v_uit := jsonb_build_object('sinds', pg_snapshot_xmin(v_nu)::text, 'alles', v_sinds is null, 'aantal', (select count(*) from public.items i where i.user_id = v_ik));
  select count(*) into v_n from public.items i where i.user_id = v_ik and (v_sinds is null or i.wijziging >= v_sinds);
  -- Heel veel items haalt de app in stukken op.
  if v_n > 4000 then v_uit := v_uit || '{"teveel":true}';
  else v_uit := v_uit || jsonb_build_object('items', (select coalesce(jsonb_agg(jsonb_build_object('soort', i.soort, 'id', i.id, 'bron', i.bron, 'eigen', i.eigen, 'gezien', i.gezien, 'verwijderd', i.verwijderd, 'bijgewerkt', i.bijgewerkt, 'toegevoegd', i.toegevoegd) order by i.soort, i.id), '[]') from public.items i where i.user_id = v_ik and (v_sinds is null or i.wijziging >= v_sinds)));
  end if;
  v_mijn := array(select l.groep_id from public.groep_leden l where l.user_id = v_ik);
  v_delen := jsonb_build_object(
    'inst', (select i.data from public.instellingen i where i.user_id = v_ik),
    'beheerder', public.is_beheerder(),
    'koppelingen', (select coalesce(jsonb_agg(jsonb_build_object('hash', k.hash, 'naam', k.naam, 'gemaakt', k.gemaakt, 'laatst', k.laatst) order by k.gemaakt), '[]') from public.koppelingen k where k.user_id = v_ik),
    'schakel', (select coalesce(jsonb_agg(jsonb_build_object('bereik', s.bereik, 'doel', s.doel, 'functie', s.functie, 'stand', s.stand) order by s.bereik, s.doel, s.functie), '[]') from public.schakelaars s),
    'info', (select jsonb_build_object('onderhoud', a.onderhoud, 'onderhoud_tekst', a.onderhoud_tekst) from public.app_info a limit 1),
    'vaknamen', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'van', v.van, 'sleutel', v.sleutel, 'naar', v.naar, 'bereik', v.bereik, 'doel', v.doel) order by v.id), '[]') from public.vaknamen v),
    'scholen', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'naam', s.naam, 'afkorting', s.afkorting, 'gemeente', s.gemeente, 'niveau', s.niveau, 'dw', s.dw, 'status', s.status) order by s.naam), '[]') from public.scholen s),
    'vakanties', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'naam', v.naam, 'van', v.van, 'tot', v.tot, 'bereik', v.bereik, 'doel', v.doel) order by v.van), '[]') from public.vakanties v),
    'semesters', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'start1', s.start1, 'start2', s.start2, 'bereik', s.bereik, 'doel', s.doel) order by s.start1), '[]') from public.semesters s),
    'examenperiodes', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'naam', x.naam, 'van', x.van, 'tot', x.tot, 'bereik', x.bereik, 'doel', x.doel) order by x.van), '[]') from public.examenperiodes x),
    'meldingen', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'soort', m.soort, 'item_id', m.item_id, 'titel', m.titel, 'tekst', m.tekst, 'status', m.status, 'antwoord', m.antwoord, 'aangemaakt', m.aangemaakt) order by m.aangemaakt desc), '[]') from (select * from public.meldingen where user_id = v_ik order by aangemaakt desc limit 50) m),
    'notis', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'titel', n.titel, 'tekst', n.tekst, 'scherm', n.scherm, 'aangemaakt', n.aangemaakt, 'gelezen', n.gelezen) order by n.aangemaakt desc), '[]') from (select * from public.notificaties where user_id = v_ik and soort not in ('admin', 'chat') order by aangemaakt desc limit 50) n),
    'chat', (select max(b.id) from public.notificaties b where b.user_id = v_ik and b.soort = 'chat'),
    'groepen', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'naam', g.naam) order by g.id), '[]') from public.groepen g where g.id = any(v_mijn)),
    'taken', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'groep_id', t.groep_id, 'titel', t.titel, 'wie', t.wie, 'deadline', t.deadline, 'uur', t.uur, 'klaar', t.klaar) order by t.id), '[]') from public.groep_taken t where t.groep_id = any(v_mijn)),
    'voorstellen', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'groep_id', v.groep_id, 'titel', v.titel, 'gekozen', v.gekozen) order by v.id), '[]') from public.groep_voorstellen v where v.groep_id = any(v_mijn)),
    'activiteit', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'soort', a.soort, 'begon', a.begon, 'dag', a.dag, 'seconden', a.seconden, 'vak', a.vak, 'titel', a.titel, 'item_id', a.item_id) order by a.begon desc), '[]') from (select * from public.activiteit where user_id = v_ik order by begon desc limit 3000) a),
    -- De tekst van notities kan lang zijn: de vingerafdruk kijkt enkel naar wanneer ze bijgewerkt zijn.
    'notities', (select coalesce(jsonb_agg(jsonb_build_array(n.id, n.bijgewerkt) order by n.bijgewerkt desc), '[]') from (select * from public.notities where user_id = v_ik order by bijgewerkt desc limit 1000) n));
  select jsonb_object_agg(d.key, md5(d.value::text)) into v_vast from jsonb_each(v_delen) d;
  select coalesce(jsonb_object_agg(d.key, d.value), '{}') into v_delen from jsonb_each(v_delen) d where p_vast->>d.key is distinct from v_vast->>d.key;
  if v_delen ? 'notities' then v_delen := v_delen || jsonb_build_object('notities', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'vak_id', n.vak_id, 'titel', n.titel, 'tekst', n.tekst, 'bijgewerkt', n.bijgewerkt) order by n.bijgewerkt desc), '[]') from (select * from public.notities where user_id = v_ik order by bijgewerkt desc limit 1000) n)); end if;
  return v_uit || jsonb_build_object('delen', v_delen, 'vast', v_vast);
end $$;
-- Is er iets verdwenen, dan zegt deze lijst wat er nog is.
create or replace function public.gradus_ids() returns jsonb language sql stable security invoker set search_path = '' as $$ select coalesce(jsonb_agg(jsonb_build_array(i.soort, i.id)), '[]') from public.items i where i.user_id = (select auth.uid()) $$;
revoke all on function public.gradus_stand(text, jsonb), public.gradus_ids() from public, anon;
grant execute on function public.gradus_stand(text, jsonb), public.gradus_ids() to authenticated;
