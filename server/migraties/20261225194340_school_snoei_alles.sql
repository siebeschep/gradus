create or replace function intern.school_snoei() returns void language sql security definer set search_path to '' as $$
  delete from public.school_bestanden b where coalesce(b.gezet, b.gevraagd, now()) < now() - interval '1 day' and case
    when b.id like 'msg:%' then not exists (select 1 from public.items i where i.user_id = b.user_id and i.soort = 'bericht' and not i.verwijderd and strpos(i.bron::text, 'fileID=' || substr(b.id, 5) || '&') > 0)
    when b.id like 'rap:%' then not exists (select 1 from public.items i where i.user_id = b.user_id and i.soort = 'rapport' and not i.verwijderd and i.id = substr(b.id, 5))
    else not exists (select 1 from public.items i where i.user_id = b.user_id and i.soort = 'bestand' and not i.verwijderd and i.id = b.id) end;
$$;
