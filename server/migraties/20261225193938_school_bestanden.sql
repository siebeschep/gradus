create table public.school_bestanden (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 260),
  url text check (length(url) <= 700),
  versie text check (length(versie) <= 60),
  gevraagd timestamptz,
  pad text,
  grootte integer,
  gezet timestamptz,
  fout text check (length(fout) <= 60),
  primary key (user_id, id)
);
alter table public.school_bestanden enable row level security;
revoke all on public.school_bestanden from anon, authenticated;
grant select on public.school_bestanden to authenticated;
create policy school_bestanden_lees on public.school_bestanden for select to authenticated using (user_id = (select auth.uid()));

create table intern.school_wees (pad text primary key);
create or replace function intern.school_weg() returns trigger language plpgsql security definer set search_path to '' as $$
begin if old.pad is not null then insert into intern.school_wees (pad) values (old.pad) on conflict do nothing; end if; return old; end $$;
revoke all on function intern.school_weg() from public, anon, authenticated;
create trigger school_weg after delete on public.school_bestanden for each row execute function intern.school_weg();

insert into storage.buckets (id, name, public, file_size_limit) values ('schoolbestanden', 'schoolbestanden', false, 26214400);
create policy sb_storage_lees on storage.objects for select to authenticated using (bucket_id = 'schoolbestanden' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- De app vraagt om een bestand klaar te zetten voor de gsm.
create or replace function public.vraag_schoolbestand(p_id text, p_url text, p_versie text) returns void language plpgsql security definer set search_path to '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'niet aangemeld' using errcode = '28000'; end if;
  if p_url !~ '^https://[a-z0-9-]+\.smartschool\.be/' then raise exception 'ongeldige link'; end if;
  if (select count(*) from public.school_bestanden where user_id = v and gevraagd is not null and gezet is null) >= 100 then raise exception 'Er staan al veel bestanden te wachten.'; end if;
  insert into public.school_bestanden (user_id, id, url, versie, gevraagd) values (v, p_id, p_url, p_versie, now())
  on conflict (user_id, id) do update set url = excluded.url, versie = excluded.versie, gevraagd = now(), fout = null, gezet = null;
end $$;
revoke all on function public.vraag_schoolbestand(text, text, text) from public, anon;
grant execute on function public.vraag_schoolbestand(text, text, text) to authenticated;

-- De extensie: wat is er gevraagd, en wat staat er al?
create or replace function public.school_vragen(p_sleutel text, p_alles boolean default false) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v uuid;
begin
  select user_id into v from public.koppelingen where hash = encode(sha256(convert_to(p_sleutel, 'UTF8')), 'hex');
  if v is null then raise exception 'ongeldige koppeling' using errcode = '28000'; end if;
  return jsonb_build_object(
    'vragen', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'url', url, 'versie', versie)), '[]') from (select * from public.school_bestanden where user_id = v and gevraagd is not null and gezet is null and fout is null order by gevraagd limit 20) x),
    'heeft', case when p_alles then (select coalesce(jsonb_object_agg(id, coalesce(versie, '')), '{}') from public.school_bestanden where user_id = v and (gezet is not null or fout is not null)) end,
    'gebruikt', (select coalesce(sum(grootte), 0) from public.school_bestanden where user_id = v and gezet is not null));
end $$;
revoke all on function public.school_vragen(text, boolean) from public;
grant execute on function public.school_vragen(text, boolean) to anon, authenticated;

-- Opruimen: enkel voor de server.
create or replace function public.school_opruim_lijst() returns text[] language sql security definer set search_path to '' as $$
  select coalesce(array_agg(p), '{}') from (
    select pad as p from intern.school_wees w where not exists (select 1 from public.school_bestanden b where b.pad = w.pad)
    union
    select o.name from storage.objects o where o.bucket_id = 'schoolbestanden' and o.created_at < now() - interval '1 day' and not exists (select 1 from public.school_bestanden b where b.pad = o.name)
  ) x $$;
create or replace function public.school_opruim_klaar(p text[]) returns void language sql security definer set search_path to '' as $$ delete from intern.school_wees where pad = any(p) $$;
revoke all on function public.school_opruim_lijst(), public.school_opruim_klaar(text[]) from public, anon, authenticated;
grant execute on function public.school_opruim_lijst(), public.school_opruim_klaar(text[]) to service_role;
