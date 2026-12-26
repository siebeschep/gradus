create function public.push_proef() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'niet aangemeld' using errcode = '42501'; end if;
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  values (auth.uid(), 'beheer', 'Testmelding', 'Meldingen werken op dit toestel.', 'vandaag', 'proef:' || to_char(now(), 'YYYYMMDDHH24MI')) on conflict do nothing;
end $$;
revoke execute on function public.push_proef from public, anon;
grant execute on function public.push_proef to authenticated;
