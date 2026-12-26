create or replace function public.bewaar_instellingen(p_velden jsonb)
returns void language plpgsql security invoker set search_path to '' as $$
begin
  if auth.uid() is null or jsonb_typeof(p_velden) <> 'object' then raise exception 'ongeldig' using errcode = '22023'; end if;
  insert into public.instellingen as i (user_id, data) values (auth.uid(), p_velden)
  on conflict (user_id) do update set data = coalesce(i.data, '{}'::jsonb) || excluded.data;
end $$;
revoke all on function public.bewaar_instellingen(jsonb) from public, anon;
grant execute on function public.bewaar_instellingen(jsonb) to authenticated;
