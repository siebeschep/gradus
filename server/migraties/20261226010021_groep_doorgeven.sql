-- 9: verwijdert de eigenaar zijn account, dan gaat de groep naar wie er het langst in zit. Is er niemand anders, dan verdwijnt ze.
create function intern.groepen_doorgeven() returns trigger language plpgsql security definer set search_path = '' as $$
declare g record; n uuid;
begin
  for g in select id from public.groepen where eigenaar = old.id for update loop
    n := null;
    select l.user_id into n from public.groep_leden l join auth.users u on u.id = l.user_id where l.groep_id = g.id and l.user_id <> old.id
      order by coalesce(u.banned_until > now(), false), l.sinds nulls first, l.user_id limit 1;
    if n is null then delete from public.groepen where id = g.id;
    else update public.groepen set eigenaar = n where id = g.id; update public.groep_leden set rol = 'eigenaar' where groep_id = g.id and user_id = n; end if;
  end loop;
  return old;
end $$;
revoke all on function intern.groepen_doorgeven() from public, anon, authenticated;
create trigger groepen_doorgeven before delete on auth.users for each row execute function intern.groepen_doorgeven();
