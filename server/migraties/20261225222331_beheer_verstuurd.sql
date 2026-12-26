-- Wat de beheerder de laatste 60 dagen stuurde, per bericht samengevat.
create or replace function public.beheer_verstuurd()
returns table(titel text, tekst text, op timestamptz, aantal bigint, aan uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.beheer_controle();
  return query select n.titel, n.tekst, min(n.aangemaakt), count(*), case when count(*) = 1 then (array_agg(n.user_id))[1] end
    from public.notificaties n where n.soort = 'beheer' group by n.sleutel, n.titel, n.tekst order by 3 desc limit 40;
end $$;
revoke all on function public.beheer_verstuurd() from public, anon;
grant execute on function public.beheer_verstuurd() to authenticated;
notify pgrst, 'reload schema';
