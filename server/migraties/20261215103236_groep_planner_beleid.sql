alter table public.groep_taken add constraint gt_titel check (length(titel) between 1 and 120);
alter table public.groep_voorstellen add constraint gv_titel check (length(titel) between 1 and 120);
alter table public.groep_voorstellen add constraint gv_opties check (jsonb_typeof(opties) = 'array' and jsonb_array_length(opties) between 1 and 8);
alter table public.groep_links add constraint gl_titel check (length(titel) between 1 and 120);
alter table public.groep_links add constraint gl_url check (url ~* '^https?://' and length(url) <= 500);
alter table public.groep_taken enable row level security;
alter table public.groep_voorstellen enable row level security;
alter table public.groep_links enable row level security;

create or replace function intern.groep_eigenaar(g uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.groepen where id = g and eigenaar = auth.uid()) $$;
grant execute on function intern.groep_eigenaar(uuid) to authenticated;

create policy gt_lees on public.groep_taken for select to authenticated using (intern.lid_van(groep_id));
create policy gt_maak on public.groep_taken for insert to authenticated with check (intern.lid_van(groep_id) and door = auth.uid() and (wie is null or intern.lid_van(groep_id)));
create policy gt_pas on public.groep_taken for update to authenticated using (intern.lid_van(groep_id)) with check (intern.lid_van(groep_id));
create policy gt_weg on public.groep_taken for delete to authenticated using (door = auth.uid() or intern.groep_eigenaar(groep_id));

create policy gv_lees on public.groep_voorstellen for select to authenticated using (intern.lid_van(groep_id));
create policy gv_maak on public.groep_voorstellen for insert to authenticated with check (intern.lid_van(groep_id) and door = auth.uid());
create policy gv_pas on public.groep_voorstellen for update to authenticated using (door = auth.uid() or intern.groep_eigenaar(groep_id)) with check (door = auth.uid() or intern.groep_eigenaar(groep_id));
create policy gv_weg on public.groep_voorstellen for delete to authenticated using (door = auth.uid() or intern.groep_eigenaar(groep_id));

create policy gl_lees on public.groep_links for select to authenticated using (intern.lid_van(groep_id));
create policy gl_maak on public.groep_links for insert to authenticated with check (intern.lid_van(groep_id) and door = auth.uid());
create policy gl_weg on public.groep_links for delete to authenticated using (door = auth.uid() or intern.groep_eigenaar(groep_id));

-- Stemmen: { gebruiker: [opties] }, enkel je eigen stem.
create or replace function public.groep_stem(p_id uuid, p_opties jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  if auth.uid() is null or jsonb_typeof(p_opties) <> 'array' or jsonb_array_length(p_opties) > 8 then raise exception 'ongeldig'; end if;
  select * into v from public.groep_voorstellen where id = p_id;
  if v is null or not intern.lid_van(v.groep_id) or v.gekozen is not null then raise exception 'niet toegestaan'; end if;
  if exists (select 1 from jsonb_array_elements_text(p_opties) o where not v.opties ? o) then raise exception 'ongeldige optie'; end if;
  update public.groep_voorstellen set stemmen = jsonb_set(stemmen, array[auth.uid()::text], p_opties) where id = p_id;
end $$;
revoke all on function public.groep_stem(uuid, jsonb) from public, anon;
grant execute on function public.groep_stem(uuid, jsonb) to authenticated;
