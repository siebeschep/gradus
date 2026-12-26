alter table public.groep_leden
  add column if not exists ontvangen_tot bigint not null default 0,
  add column if not exists gelezen_tot bigint not null default 0,
  add column if not exists gelezen_op timestamptz;

-- p: [{"g": groep, "o": ontvangen tot bericht, "l": gelezen tot bericht}]. Enkel voor jezelf, enkel vooruit, nooit verder dan het laatste bericht.
create or replace function public.chat_stand(p jsonb)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 100 then raise exception 'ongeldig' using errcode = '22023'; end if;
  update public.groep_leden d set
    ontvangen_tot = greatest(d.ontvangen_tot, x.o, x.l),
    gelezen_op = case when x.l > d.gelezen_tot then now() else d.gelezen_op end,
    gelezen_tot = greatest(d.gelezen_tot, x.l)
  from (
    select v.g, least(coalesce(v.o, 0), m.laatste) o, least(coalesce(v.l, 0), m.laatste) l
    from jsonb_to_recordset(p) as v(g uuid, o bigint, l bigint)
    cross join lateral (select coalesce(max(b.id), 0) laatste from public.berichten b where b.groep_id = v.g) m
  ) x
  where d.groep_id = x.g and d.user_id = auth.uid()
    and (greatest(x.o, x.l) > d.ontvangen_tot or x.l > d.gelezen_tot);
end $$;
revoke all on function public.chat_stand(jsonb) from public, anon;
grant execute on function public.chat_stand(jsonb) to authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='groep_leden') then
    alter publication supabase_realtime add table public.groep_leden;
  end if;
end $$;
